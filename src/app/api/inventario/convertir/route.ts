import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { cookies } from "next/headers";
import { AuthError, getSessionContextById } from "@/lib/auth";
import { assertHasPermission } from "@/lib/auth";
import { assertStoreAccess } from "@/lib/store-access";
import { HttpError, applyStockDelta, createTxAudit, dec, money, qtyDec } from "@/lib/sale-service";

// Conversión inicial de productos legacy a StoreProduct por sucursal.
// Solo catálogo (Bloque 4): no toca ventas, clientes ni saldos.
// Confirmación explícita y admin: el usuario valida el conteo antes de operar.
async function resolveStoreId(request: Request, bodyStoreId: unknown) {
  const cookieStore = await cookies();
  const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
  const session = await getSessionContextById(sessionId);
  await assertHasPermission(session.userId, "producto_editar");
  const fromBody = Number(bodyStoreId);
  const storeId =
    Number.isFinite(fromBody) && fromBody > 0 ? fromBody : session.storeId;
  if (!storeId) {
    throw new HttpError("Selecciona una sucursal para convertir el catálogo.", 400);
  }
  await assertStoreAccess(session.userId, storeId);
  return { session, storeId };
}

// GET (sin body) -> vista previa: productos sin StoreProduct en la sucursal.
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { storeId } = await resolveStoreId(request, searchParams.get("storeId"));

    const products = await prisma.product.findMany({
      where: { isActive: true },
      orderBy: { id: "asc" },
      select: {
        id: true,
        barcode: true,
        name: true,
        price: true,
        stock: true,
        taxExempt: true,
        storeProducts: { where: { storeId }, select: { id: true } },
      },
    });

    const pendientes = products
      .filter((p) => p.storeProducts.length === 0)
      .map((p) => ({
        productId: p.id,
        barcode: p.barcode,
        name: p.name,
        price: p.price.toString(),
        stock: p.stock,
        taxExempt: p.taxExempt,
      }));

    return NextResponse.json({
      storeId,
      totalActivos: products.length,
      yaConvertidos: products.length - pendientes.length,
      pendientes: pendientes.length,
      productos: pendientes,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission },
        { status: error.status }
      );
    }
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[inventario/convertir] GET error:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

// POST { storeId?, counts?: { [productId]: stock } , confirm: true }
// Crea los StoreProduct faltantes con precio legacy y stock validado (conteo o stock legacy),
// registrando el movimiento APERTURA. Idempotente: los ya convertidos se omiten.
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      storeId?: number;
      counts?: Record<string, unknown>;
      confirm?: boolean;
    };
    const { session, storeId } = await resolveStoreId(request, body.storeId);

    if (body.confirm !== true) {
      throw new HttpError("Debes confirmar expresamente la conversión (confirm: true).", 400);
    }

    const store = await prisma.store.findUnique({
      where: { id: storeId },
      select: { id: true, businessId: true },
    });
    if (!store) throw new HttpError("Sucursal no encontrada.", 404);

    const result = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { isActive: true },
        orderBy: { id: "asc" },
      });

      let creados = 0;
      let omitidos = 0;
      const detalles: Array<{ productId: number; stock: string }> = [];

      for (const product of products) {
        const existing = await tx.storeProduct.findFirst({
          where: { storeId, productId: product.id },
          select: { id: true },
        });
        if (existing) {
          omitidos += 1;
          continue;
        }

        const countRaw = body.counts?.[String(product.id)];
        const stock =
          countRaw === undefined || countRaw === null || countRaw === ""
            ? qtyDec(product.stock)
            : qtyDec(String(countRaw));

        const created = await tx.storeProduct.create({
          data: {
            storeId,
            productId: product.id,
            salePrice: money(product.price),
            // Sin precio de mayoreo ni costo histórico en el legacy:
            // el costo promedio parte en 0 y se carga con la primera compra.
            costAverage: money(0),
            costLast: money(0),
            stockQuantity: qtyDec(0),
          },
        });

        if (stock.greaterThan(0)) {
          // applyStockDelta suma el delta sobre el StoreProduct recién creado (0).
          await applyStockDelta(tx, {
            storeId,
            productId: product.id,
            storeProductId: created.id,
            businessId: store.businessId ?? undefined,
            delta: stock,
            type: "APERTURA",
            unitCost: money(product.price),
            userId: session.userId,
            referenceType: "CONVERSION_INICIAL",
            notes: "Conversión inicial desde catálogo legacy (validada por el administrador).",
          });
        } else if (stock.lessThan(0)) {
          // Conteo negativo: se registra como ajuste para dejar huella, no como apertura.
          await applyStockDelta(tx, {
            storeId,
            productId: product.id,
            storeProductId: created.id,
            businessId: store.businessId ?? undefined,
            delta: stock,
            type: "AJUSTE",
            unitCost: money(product.price),
            userId: session.userId,
            referenceType: "CONVERSION_INICIAL",
            notes: "Conteo inicial negativo registrado desde catálogo legacy.",
          });
        } else {
          // Stock cero: se deja el movimiento APERTURA en 0 para trazabilidad.
          await applyStockDelta(tx, {
            storeId,
            productId: product.id,
            storeProductId: created.id,
            businessId: store.businessId ?? undefined,
            delta: qtyDec(0),
            type: "APERTURA",
            unitCost: money(product.price),
            userId: session.userId,
            referenceType: "CONVERSION_INICIAL",
            notes: "Conversión inicial sin existencia.",
          });
        }

        creados += 1;
        detalles.push({ productId: product.id, stock: dec(stock).toString() });
      }

      await createTxAudit(tx, {
        actorUserId: session.userId,
        action: "inventario_convertir",
        entityType: "store",
        entityId: storeId,
        message: "Conversión inicial de catálogo ejecutada",
        dataJson: { creados, omitidos, detalles },
      });

      return { creados, omitidos, detalles };
    });

    return NextResponse.json({ storeId, ...result }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission },
        { status: error.status }
      );
    }
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[inventario/convertir] POST error:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
