import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { AuthError, assertHasPermission, getSessionContextById } from "@/lib/auth";
import { assertStoreAccess } from "@/lib/store-access";
import { HttpError, applyStockDelta, createTxAudit, money, qtyDec } from "@/lib/sale-service";
import { csvToTable, normalizeHeader, pick, toNumber } from "@/lib/csv";

type ImportRow = {
  row: number;
  barcode: string | null;
  name: string;
  salePrice: number | null;
  wholesalePrice: number | null;
  cost: number | null;
  stock: number | null;
  minStock: number | null;
  department: string | null;
  typeRaw: string | null;
  errors: string[];
};

function mapType(raw: string | null) {
  if (!raw) return "PIEZA" as const;
  const t = normalizeHeader(raw);
  if (t.includes("granel") || t.includes("peso")) return "GRANEL" as const;
  if (t.includes("paquete")) return "PAQUETE" as const;
  if (t.includes("servicio")) return "SERVICIO" as const;
  return "PIEZA" as const;
}

function parseRows(csv: string): ImportRow[] {
  const table = csvToTable(csv);
  return table.rows.map((row, index) => {
    const errors: string[] = [];
    const name = pick(row, table, ["descripcion", "description", "name", "nombre", "producto"]).trim();
    const salePrice = toNumber(pick(row, table, ["precioventa", "precio", "price", "venta"]));
    const barcodeRaw = pick(row, table, ["codigo", "code", "barcode", "ean", "sku"]).trim();
    if (!name) errors.push("Falta la descripción/nombre del producto.");
    if (salePrice === null || salePrice < 0) errors.push("Precio de venta inválido.");
    return {
      row: index + 2,
      barcode: barcodeRaw || null,
      name,
      salePrice,
      wholesalePrice: toNumber(pick(row, table, ["preciomayoreo", "mayoreo", "wholesale"])),
      cost: toNumber(pick(row, table, ["preciocosto", "costo", "cost"])),
      stock: toNumber(pick(row, table, ["existencia", "stock", "inventario", "cantidad"])),
      minStock: toNumber(pick(row, table, ["invminimo", "minimoreferencia", "stockminimo", "minstock"])),
      department: pick(row, table, ["departamento", "categoria", "category", "dept"]).trim() || null,
      typeRaw: pick(row, table, ["tipodeventa", "type", "tipo"]).trim() || null,
      errors,
    };
  });
}

async function resolveCategoryId(tx: Prisma.TransactionClient, department: string | null): Promise<number | null> {
  if (!department) return null;
  const byName = await tx.category.findFirst({ where: { name: department } });
  if (byName) return byName.id;
  const base = normalizeHeader(department).toUpperCase().slice(0, 30) || "GENERAL";
  let code = base;
  let suffix = 2;
  for (;;) {
    const byCode = await tx.category.findUnique({ where: { code } });
    if (!byCode) break;
    code = `${base}_${suffix}`;
    suffix += 1;
  }
  const created = await tx.category.create({ data: { code, name: department } });
  return created.id;
}

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    if (!sessionId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }
    const session = await getSessionContextById(sessionId);
    if (!session) {
      return NextResponse.json({ error: "Sesión inválida" }, { status: 401 });
    }

    const body = (await req.json().catch(() => ({}))) as {
      csv?: string;
      storeId?: number | null;
      confirm?: boolean;
    };
    const csv = String(body.csv ?? "");
    if (!csv.trim()) throw new HttpError("Debes enviar el contenido CSV a importar.", 400);

    const storeIdRaw = Number(body.storeId ?? session.storeId ?? 0);
    if (!Number.isInteger(storeIdRaw) || storeIdRaw <= 0) {
      throw new HttpError("Selecciona una sucursal válida para importar.", 400);
    }
    const storeId = storeIdRaw;

    const rows = parseRows(csv);

    // Vista previa: valida y detecta crear/actualizar sin escribir en la base.
    if (!body.confirm) {
      await assertHasPermission(session.userId, "inventario_consultar");
      await assertStoreAccess(session.userId, storeId);
      const mapped: (ImportRow & { action: "crear" | "actualizar" })[] = [];
      for (const r of rows) {
        let action: "crear" | "actualizar" = "crear";
        if (r.barcode) {
          const existing = await prisma.product.findUnique({
            where: { barcode: r.barcode },
            select: { id: true },
          });
          if (existing) action = "actualizar";
        }
        mapped.push({ ...r, action });
      }
      const errors = mapped
        .filter((r) => r.errors.length > 0)
        .map((r) => ({ row: r.row, error: r.errors.join(" ") }));
      return NextResponse.json({
        preview: true,
        storeId,
        total: mapped.length,
        valid: mapped.length - errors.length,
        create: mapped.filter((r) => r.action === "crear" && r.errors.length === 0).length,
        update: mapped.filter((r) => r.action === "actualizar" && r.errors.length === 0).length,
        errors,
        rows: mapped,
      });
    }

    // Confirmación: escribe fila por fila en transacciones independientes.
    await assertHasPermission(session.userId, "producto_crear");
    await assertStoreAccess(session.userId, storeId);

    let creados = 0;
    let actualizados = 0;
    const runtimeErrors: { row: number; error: string }[] = [];
    const validationErrors = rows
      .filter((r) => r.errors.length > 0)
      .map((r) => ({ row: r.row, error: r.errors.join(" ") }));

    for (const r of rows) {
      if (r.errors.length > 0 || r.salePrice === null) continue;
      try {
        const salePrice = money(r.salePrice);
        const wholesalePrice = r.wholesalePrice !== null ? money(r.wholesalePrice) : null;
        const cost = r.cost !== null ? money(r.cost) : money(0);
        const minStock = r.minStock !== null ? qtyDec(r.minStock) : null;
        const stockTarget = qtyDec(r.stock ?? 0);
        const type = mapType(r.typeRaw);

        const outcome = await prisma.$transaction(async (tx) => {
          const categoryId = await resolveCategoryId(tx, r.department);
          const existing = r.barcode
            ? await tx.product.findUnique({ where: { barcode: r.barcode } })
            : null;

          let productId: number;
          let isNew: boolean;
          let sp = null as Awaited<ReturnType<typeof tx.storeProduct.findFirst>>;

          if (existing) {
            isNew = false;
            productId = existing.id;
            await tx.product.update({
              where: { id: existing.id },
              data: {
                name: r.name,
                price: salePrice,
                categoryId,
                ...(r.typeRaw ? { type } : {}),
              },
            });
          } else {
            isNew = true;
            const created = await tx.product.create({
              data: {
                name: r.name,
                barcode: r.barcode,
                description: r.name,
                price: salePrice,
                stock: 0,
                categoryId,
                type,
              },
            });
            productId = created.id;
          }

          sp = await tx.storeProduct.findFirst({ where: { storeId, productId } });
          if (!sp) {
            sp = await tx.storeProduct.create({
              data: {
                storeId,
                productId,
                salePrice,
                wholesalePrice,
                costAverage: cost,
                costLast: cost,
                stockQuantity: qtyDec(0),
                minStock,
              },
            });
          } else {
            await tx.storeProduct.update({
              where: { id: sp.id },
              data: {
                salePrice,
                ...(r.wholesalePrice !== null ? { wholesalePrice } : {}),
                ...(r.cost !== null ? { costLast: cost } : {}),
                ...(r.minStock !== null ? { minStock } : {}),
              },
            });
          }

          const currentStock = qtyDec(sp.stockQuantity);
          const delta = stockTarget.minus(currentStock);
          let finalStock = currentStock;
          if (!delta.isZero()) {
            const applied = await applyStockDelta(tx, {
              storeId,
              productId,
              storeProductId: sp.id,
              delta,
              type: isNew ? (delta.gt(0) ? "APERTURA" : "AJUSTE") : "AJUSTE",
              unitCost: cost,
              userId: session.userId,
              referenceType: "importacion_csv",
              referenceId: r.row,
              notes: `Importación CSV fila ${r.row}`,
            });
            finalStock = applied.stockAfter;
          }

          // Espejo legacy redondeado para pantallas antiguas.
          await tx.product.update({
            where: { id: productId },
            data: { stock: Math.round(finalStock.toNumber()) },
          });

          await createTxAudit(tx, {
            actorUserId: session.userId,
            action: "producto_importar",
            entityType: "product",
            entityId: productId,
            message: `Importación CSV fila ${r.row} (${isNew ? "crear" : "actualizar"})`,
            dataJson: {
              row: r.row,
              barcode: r.barcode,
              name: r.name,
              storeId,
              salePrice: String(salePrice),
              stock: String(finalStock),
              isNew,
            },
          });

          return isNew;
        });

        if (outcome) creados += 1;
        else actualizados += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message.split("\n")[0] : "Error desconocido";
        runtimeErrors.push({ row: r.row, error: message });
      }
    }

    return NextResponse.json(
      {
        preview: false,
        storeId,
        total: rows.length,
        creados,
        actualizados,
        omitidosInvalidos: validationErrors.length,
        errors: [...validationErrors, ...runtimeErrors],
      },
      { status: 201 },
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission },
        { status: error.status },
      );
    }
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return NextResponse.json({ error: "Error al importar productos" }, { status: 500 });
  }
}
