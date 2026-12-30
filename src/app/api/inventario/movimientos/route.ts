import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { cookies } from "next/headers";
import { assertHasPermission, AuthError, getSessionContextById } from "@/lib/auth";
import { assertStoreAccess } from "@/lib/store-access";
import {
  HttpError,
  dec,
  money,
  qtyDec,
  applyStockDelta,
  createTxAudit,
} from "@/lib/sale-service";
import { Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

function jsonError(error: unknown) {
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
  return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
}

// GET /api/inventario/movimientos?storeId=&productId=&limit=
export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    await assertHasPermission(session.userId, "inventario_consultar");

    const { searchParams } = new URL(request.url);
    const storeId = Number(searchParams.get("storeId") || session.storeId || 0);
    const productIdParam = searchParams.get("productId");
    const limit = Math.min(Math.max(Number(searchParams.get("limit") || 50), 1), 100);

    const where: Prisma.InventoryMovementWhereInput = {};
    if (storeId > 0) {
      await assertStoreAccess(session.userId, storeId);
      where.storeId = storeId;
    }
    if (productIdParam) where.productId = Number(productIdParam);

    const movements = await prisma.inventoryMovement.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        product: { select: { id: true, name: true, barcode: true } },
        user: { select: { id: true, username: true, displayName: true } },
      },
    });

    return NextResponse.json(
      movements.map((m) => ({
        ...m,
        quantity: m.quantity.toString(),
        stockBefore: m.stockBefore.toString(),
        stockAfter: m.stockAfter.toString(),
        unitCost: m.unitCost.toString(),
      })),
    );
  } catch (error) {
    return jsonError(error);
  }
}

type MovementType = "COMPRA" | "AJUSTE" | "MERMA" | "TRASPASO";

// POST /api/inventario/movimientos
// COMPRA: suma stock y actualiza costo promedio ponderado.
// AJUSTE: cantidad con signo. MERMA: resta. TRASPASO: mueve entre sucursales con kardex en ambas.
export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

    const type = String(body.type || "").toUpperCase() as MovementType;
    if (!["COMPRA", "AJUSTE", "MERMA", "TRASPASO"].includes(type)) {
      throw new HttpError("Tipo de movimiento inválido. Usa COMPRA, AJUSTE, MERMA o TRASPASO.", 400);
    }

    if (type === "COMPRA") {
      await assertHasPermission(session.userId, "inventario_consultar");
    } else {
      await assertHasPermission(session.userId, "inventario_merma_ajustar");
    }

    const productId = body.productId != null ? Number(body.productId) : null;
    const storeProductId = body.storeProductId != null ? Number(body.storeProductId) : null;
    if (!productId && !storeProductId) {
      throw new HttpError("Indica productId o storeProductId.", 400);
    }

    const quantityRaw = body.quantity != null ? dec(String(body.quantity)) : null;
    if (!quantityRaw || quantityRaw.lte(0) && type !== "AJUSTE") {
      if (type !== "AJUSTE") throw new HttpError("La cantidad debe ser mayor que cero.", 400);
    }
    const quantity = qtyDec(body.quantity != null ? String(body.quantity) : "0");
    if (type === "AJUSTE" && quantity.eq(0)) {
      throw new HttpError("El ajuste no puede ser cero.", 400);
    }
    if (type !== "AJUSTE" && quantity.lte(0)) {
      throw new HttpError("La cantidad debe ser mayor que cero.", 400);
    }

    const unitCost = body.unitCost != null ? money(String(body.unitCost)) : null;
    const notes = typeof body.notes === "string" ? body.notes : undefined;

    const result = await prisma.$transaction(async (tx) => {
      let sp = storeProductId
        ? await tx.storeProduct.findUnique({ where: { id: storeProductId }, include: { product: true } })
        : null;
      if (storeProductId && !sp) throw new HttpError("El registro de sucursal indicado no existe.", 404);

      const resolvedProductId = productId ?? sp?.productId ?? null;
      if (!resolvedProductId) throw new HttpError("Indica productId o storeProductId.", 400);

      const requestedStoreId = body.storeId != null ? Number(body.storeId) : null;
      const storeId = sp?.storeId ?? requestedStoreId ?? session.storeId ?? null;
      if (!storeId) throw new HttpError("Indica la sucursal del movimiento.", 400);
      await assertStoreAccess(session.userId, storeId);

      if (!sp) {
        sp = await tx.storeProduct.findFirst({
          where: { storeId, productId: resolvedProductId },
          include: { product: true },
        });
      }
      const product = sp?.product ?? (await tx.product.findUnique({ where: { id: resolvedProductId } }));
      if (!product) throw new HttpError("Producto no encontrado.", 404);

      const cost = unitCost ?? sp?.costLast ?? dec(product.price);

      if (type === "COMPRA") {
        // Costo promedio ponderado antes de sumar el stock.
        if (sp) {
          const before = dec(sp.stockQuantity);
          const avg = dec(sp.costAverage);
          const denominator = before.plus(quantity);
          const newAvg = denominator.gt(0)
            ? avg.times(before).plus(cost.times(quantity)).div(denominator)
            : cost;
          await tx.storeProduct.update({
            where: { id: sp.id },
            data: { costAverage: money(newAvg), costLast: money(cost) },
          });
        }
        const applied = await applyStockDelta(tx, {
          storeId,
          productId: resolvedProductId,
          storeProductId: sp?.id ?? null,
          businessId: product.businessId ?? null,
          delta: quantity,
          type: "COMPRA",
          unitCost: cost,
          userId: session.userId,
          referenceType: "COMPRA",
          notes,
        });
        await createTxAudit(tx, {
          actorUserId: session.userId,
          action: "inventario_compra",
          entityType: "Product",
          entityId: resolvedProductId,
          message: `Compra de ${quantity.toString()} unidades`,
          dataJson: { storeId, movementType: type, stockAfter: applied.stockAfter.toString() },
        });
        return { type, stockAfter: applied.stockAfter.toString(), storeProductId: applied.storeProductId };
      }

      if (type === "AJUSTE") {
        const applied = await applyStockDelta(tx, {
          storeId,
          productId: resolvedProductId,
          storeProductId: sp?.id ?? null,
          businessId: product.businessId ?? null,
          delta: quantity,
          type: "AJUSTE",
          unitCost: cost,
          userId: session.userId,
          referenceType: "AJUSTE",
          notes,
        });
        await createTxAudit(tx, {
          actorUserId: session.userId,
          action: "inventario_ajuste",
          entityType: "Product",
          entityId: resolvedProductId,
          message: `Ajuste de stock ${quantity.toString()}`,
          dataJson: { storeId, movementType: type, stockAfter: applied.stockAfter.toString() },
        });
        return { type, stockAfter: applied.stockAfter.toString(), storeProductId: applied.storeProductId };
      }

      if (type === "MERMA") {
        const applied = await applyStockDelta(tx, {
          storeId,
          productId: resolvedProductId,
          storeProductId: sp?.id ?? null,
          businessId: product.businessId ?? null,
          delta: quantity.negated(),
          type: "MERMA",
          unitCost: cost,
          userId: session.userId,
          referenceType: "MERMA",
          notes,
        });
        await createTxAudit(tx, {
          actorUserId: session.userId,
          action: "inventario_merma",
          entityType: "Product",
          entityId: resolvedProductId,
          message: `Merma de ${quantity.toString()} unidades`,
          dataJson: { storeId, movementType: type, stockAfter: applied.stockAfter.toString() },
        });
        return { type, stockAfter: applied.stockAfter.toString(), storeProductId: applied.storeProductId };
      }

      // TRASPASO entre sucursales
      const destinationStoreId = body.destinationStoreId != null ? Number(body.destinationStoreId) : null;
      if (!destinationStoreId || destinationStoreId === storeId) {
        throw new HttpError("Indica una sucursal destino distinta del origen.", 400);
      }
      await assertStoreAccess(session.userId, destinationStoreId);

      let destSp = await tx.storeProduct.findFirst({
        where: { storeId: destinationStoreId, productId: resolvedProductId },
      });
      if (!destSp) {
        destSp = await tx.storeProduct.create({
          data: {
            storeId: destinationStoreId,
            productId: resolvedProductId,
            salePrice: money(sp?.salePrice ?? product.price),
            wholesalePrice: sp?.wholesalePrice ?? null,
            costAverage: money(sp?.costAverage ?? cost),
            costLast: money(sp?.costLast ?? cost),
            stockQuantity: dec(0),
          },
        });
      }

      const out = await applyStockDelta(tx, {
        storeId,
        productId: resolvedProductId,
        storeProductId: sp?.id ?? null,
        businessId: product.businessId ?? null,
        delta: quantity.negated(),
        type: "TRASPASO_SALIDA",
        unitCost: cost,
        userId: session.userId,
        referenceType: "TRASPASO",
        notes: notes ? `${notes} (hacia sucursal ${destinationStoreId})` : `Traspaso hacia sucursal ${destinationStoreId}`,
      });
      const inn = await applyStockDelta(tx, {
        storeId: destinationStoreId,
        productId: resolvedProductId,
        storeProductId: destSp.id,
        businessId: product.businessId ?? null,
        delta: quantity,
        type: "TRASPASO_ENTRADA",
        unitCost: cost,
        userId: session.userId,
        referenceType: "TRASPASO",
        notes: notes ? `${notes} (desde sucursal ${storeId})` : `Traspaso desde sucursal ${storeId}`,
      });
      await createTxAudit(tx, {
        actorUserId: session.userId,
        action: "inventario_traspaso",
        entityType: "Product",
        entityId: resolvedProductId,
        message: `Traspaso de ${quantity.toString()} unidades entre sucursales`,
        dataJson: {
          fromStoreId: storeId,
          toStoreId: destinationStoreId,
          originStockAfter: out.stockAfter.toString(),
          destinationStockAfter: inn.stockAfter.toString(),
        },
      });
      return {
        type,
        fromStockAfter: out.stockAfter.toString(),
        toStockAfter: inn.stockAfter.toString(),
        storeProductId: out.storeProductId,
        destinationStoreProductId: inn.storeProductId,
      };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}
