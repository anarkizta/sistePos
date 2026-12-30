import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { AuthError, assertHasPermission, getSessionContextById } from "@/lib/auth";
import { auditValue } from "@/lib/audit";
import { assertStoreAccess } from "@/lib/store-access";
import {
  HttpError,
  applyStockDelta,
  createTxAudit,
  dec,
  money,
  qtyDec,
} from "@/lib/sale-service";

// GET /api/productos → Listar todos los productos
export async function GET() {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get("sp_session_id")?.value ?? "";
    const sessionId = Number(raw);
    const session = await getSessionContextById(sessionId);
    await assertHasPermission(session.userId, "inventario_consultar");

    const products = await prisma.product.findMany({
      where: { isActive: true },
      orderBy: { id: "desc" },
      include: {
        category: { select: { id: true, code: true, name: true } },
        storeProducts: session.storeId
          ? { where: { storeId: session.storeId }, take: 1 }
          : { take: 0 },
      },
    });
    // Precio/stock efectivos de la sucursal para el POS; se conservan price/stock legacy.
    return NextResponse.json(
      products.map((p) => {
        const sp = p.storeProducts[0] ?? null;
        return {
          ...p,
          salePrice: sp ? String(sp.salePrice) : String(p.price),
          stockQuantity: sp ? String(sp.stockQuantity) : String(p.stock),
          storeProductId: sp?.id ?? null,
        };
      }),
    );
  } catch (error) {
    console.error("Error en GET /api/productos:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al obtener productos" }, { status: 500 });
  }
}

// POST /api/productos → Crear un nuevo producto
export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get("sp_session_id")?.value ?? "";
    const sessionId = Number(raw);
    const session = await getSessionContextById(sessionId);
    await assertHasPermission(session.userId, "producto_crear");

    const data = await request.json();

    if (!data.name || data.price === undefined) {
      return NextResponse.json(
        { error: "Los campos nombre y precio son obligatorios" },
        { status: 400 }
      );
    }

    const storeIdRaw =
      data.storeId !== undefined && data.storeId !== null && String(data.storeId) !== ""
        ? Number(data.storeId)
        : session.storeId ?? null;
    if (!storeIdRaw) {
      throw new HttpError("Selecciona una sucursal para crear el producto", 400);
    }
    await assertStoreAccess(session.userId, storeIdRaw);
    const storeId = storeIdRaw;
    const salePrice = money(parseFloat(data.price));
    const initialStock = qtyDec(parseInt(data.stock ?? "0"));
    const wholesalePrice =
      data.wholesalePrice !== undefined && data.wholesalePrice !== null && String(data.wholesalePrice) !== ""
        ? money(parseFloat(data.wholesalePrice))
        : null;
    const initialCost =
      data.cost !== undefined && data.cost !== null && String(data.cost) !== ""
        ? money(parseFloat(data.cost))
        : dec(0);

    const product = await prisma.$transaction(async (tx) => {
      const created = await tx.product.create({
        data: {
          name: String(data.name).trim(),
          barcode: data.barcode ? String(data.barcode).trim() : null,
          description: data.description ? String(data.description).trim() : null,
          price: salePrice,
          stock: Number(initialStock.toFixed(0)),
          categoryId:
            data.categoryId !== undefined && data.categoryId !== null && String(data.categoryId) !== ""
              ? Number(data.categoryId)
              : null,
          taxExempt: data.taxExempt === true || data.taxExempt === "true",
        type: (["PIEZA", "PAQUETE", "GRANEL", "SERVICIO"].includes(String(data.type ?? "PIEZA")) ? String(data.type ?? "PIEZA") : "PIEZA") as "PIEZA" | "PAQUETE" | "GRANEL" | "SERVICIO",
        },
        include: {
          category: { select: { id: true, code: true, name: true } },
        },
      });

      const sp = await tx.storeProduct.create({
        data: {
          storeId,
          productId: created.id,
          salePrice,
          wholesalePrice,
          costAverage: initialCost,
          costLast: initialCost,
          minStock:
            data.minStock !== undefined && data.minStock !== null && String(data.minStock) !== ""
              ? qtyDec(parseFloat(data.minStock))
              : null,
        },
      });

      if (initialStock.gt(0)) {
        await applyStockDelta(tx, {
          storeId,
          productId: created.id,
          storeProductId: sp.id,
          delta: initialStock,
          type: "APERTURA",
          unitCost: initialCost,
          userId: session.userId,
          notes: "Stock inicial al crear producto",
        });
      } else if (initialStock.lt(0)) {
        await applyStockDelta(tx, {
          storeId,
          productId: created.id,
          storeProductId: sp.id,
          delta: initialStock,
          type: "AJUSTE",
          unitCost: initialCost,
          userId: session.userId,
          notes: "Stock inicial negativo al crear producto",
        });
      }

      await createTxAudit(tx, {
        actorUserId: session.userId,
        action: "producto_crear",
        entityType: "product",
        entityId: created.id,
        message: `Alta de producto id=${created.id} sucursal=${storeId}`,
        dataJson: {
          name: created.name,
          barcode: created.barcode,
          price: auditValue(created.price),
          stock: String(initialStock),
          storeId,
          storeProductId: sp.id,
          categoryId: created.categoryId ?? null,
        },
      });

      const spAfter = await tx.storeProduct.findUnique({ where: { id: sp.id } });
      return {
        ...created,
        salePrice: spAfter?.salePrice ?? salePrice,
        stockQuantity: spAfter?.stockQuantity ?? initialStock,
        storeProductId: sp.id,
      };
    });

    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    console.error("Error en POST /api/productos:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return NextResponse.json(
          { error: "Ya existe un producto con ese código de barras" },
          { status: 409 }
        );
      }
    }
    return NextResponse.json({ error: "Error al crear producto" }, { status: 500 });
  }
}
