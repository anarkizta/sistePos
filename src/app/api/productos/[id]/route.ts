import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import {
  AuthError,
  assertHasPermission,
  assertHasPermissionOrAuthorization,
  getSessionContextById,
} from "@/lib/auth";
import { auditValue, createAuditEvent, diffFields } from "@/lib/audit";
import { assertStoreAccess } from "@/lib/store-access";
import {
  HttpError,
  applyStockDelta,
  createTxAudit,
  dec,
  money,
  qtyDec,
} from "@/lib/sale-service";

type Params = { params: Promise<{ id: string }> };

// GET /api/productos/[id]
export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get("sp_session_id")?.value ?? "";
    const sessionId = Number(raw);
    const session = await getSessionContextById(sessionId);
    await assertHasPermission(session.userId, "inventario_consultar");

    const product = await prisma.product.findUnique({
      where: { id: Number(id) },
      include: { category: { select: { id: true, code: true, name: true } } },
    });
    if (!product) {
      return NextResponse.json({ error: "Producto no encontrado" }, { status: 404 });
    }
    return NextResponse.json(product);
  } catch (error) {
    console.error(`Error en GET /api/productos/${id}:`, error);
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Error al obtener producto" }, { status: 500 });
  }
}

// PUT /api/productos/[id]
export async function PUT(req: Request, { params }: Params) {
  const { id } = await params;
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get("sp_session_id")?.value ?? "";
    const sessionId = Number(raw);
    const session = await getSessionContextById(sessionId);
    const authId = Number(req.headers.get("x-sp-authorization-id") ?? "");
    await assertHasPermissionOrAuthorization(
      session.userId,
      "producto_editar",
      authId,
      "producto_editar",
    );

    const data = await req.json();
    const pid = Number(id);
    const before = await prisma.product.findUnique({ where: { id: pid } });
    if (!before) {
      return NextResponse.json({ error: "Producto no encontrado" }, { status: 404 });
    }

    const targetStoreId = data.storeId ? Number(data.storeId) : session.storeId;
    if (!targetStoreId) {
      return NextResponse.json(
        { error: "Selecciona una sucursal para editar el producto." },
        { status: 400 },
      );
    }
    await assertStoreAccess(session.userId, targetStoreId);

    const price = money(String(data.price ?? before.price));
    const categoryId =
      data.categoryId !== undefined && data.categoryId !== null && String(data.categoryId) !== ""
        ? Number(data.categoryId)
        : null;
    const hasStockInput =
      data.stock !== undefined && data.stock !== null && String(data.stock) !== "";
    const targetStock = hasStockInput ? qtyDec(String(data.stock)) : null;
    const wholesalePrice =
      data.wholesalePrice !== undefined &&
      data.wholesalePrice !== null &&
      String(data.wholesalePrice) !== ""
        ? money(String(data.wholesalePrice))
        : undefined;
    const minStock =
      data.minStock !== undefined && data.minStock !== null && String(data.minStock) !== ""
        ? qtyDec(String(data.minStock))
        : undefined;

    const product = await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: pid },
        data: {
          name: data.name,
          barcode: data.barcode || null,
          description: data.description || null,
          price,
          categoryId,
          ...(data.type ? { type: data.type } : {}),
          ...(data.taxExempt !== undefined
            ? { taxExempt: data.taxExempt === true || data.taxExempt === "true" }
            : {}),
        },
      });

      let sp = await tx.storeProduct.findFirst({
        where: { storeId: targetStoreId, productId: pid },
      });
      if (!sp) {
        sp = await tx.storeProduct.create({
          data: {
            storeId: targetStoreId,
            productId: pid,
            salePrice: price,
            wholesalePrice: wholesalePrice ?? null,
            costAverage: dec(0),
            costLast: dec(0),
            stockQuantity: dec(before.stock),
            minStock: minStock ?? null,
          },
        });
      } else {
        sp = await tx.storeProduct.update({
          where: { id: sp.id },
          data: {
            salePrice: price,
            ...(wholesalePrice !== undefined ? { wholesalePrice } : {}),
            ...(minStock !== undefined ? { minStock } : {}),
          },
        });
      }

      let finalStock = sp.stockQuantity;
      if (targetStock !== null) {
        const delta = qtyDec(targetStock.minus(sp.stockQuantity));
        if (!delta.isZero()) {
          const applied = await applyStockDelta(tx, {
            storeId: targetStoreId,
            productId: pid,
            storeProductId: sp.id,
            delta,
            type: "AJUSTE",
            unitCost: price,
            userId: session.userId,
            notes: "Ajuste de stock desde edición de producto",
          });
          finalStock = applied.stockAfter;
        }
      }

      return tx.product.update({
        where: { id: pid },
        data: { stock: Math.round(finalStock.toNumber()) },
        include: { category: { select: { id: true, code: true, name: true } } },
      });
    });

    const beforeRec: Record<string, unknown> = {
      name: before.name,
      barcode: before.barcode,
      description: before.description,
      price: before.price,
      stock: before.stock,
      categoryId: before.categoryId,
    };
    const afterRec: Record<string, unknown> = {
      name: product.name,
      barcode: product.barcode,
      description: product.description,
      price: product.price,
      stock: product.stock,
      categoryId: product.categoryId,
    };
    const fields = diffFields(
      "product",
      ["name", "barcode", "description", "price", "stock", "categoryId"],
      beforeRec,
      afterRec,
    );

    await createAuditEvent({
      actorUserId: session.userId,
      action: "producto_editar",
      entityType: "product",
      entityId: product.id,
      message: `Edicion producto id=${product.id}`,
      dataJson: {
        before: {
          name: auditValue(before.name),
          barcode: auditValue(before.barcode),
          description: auditValue(before.description),
          price: auditValue(before.price),
          stock: auditValue(before.stock),
          categoryId: auditValue(before.categoryId),
        },
        after: {
          name: auditValue(product.name),
          barcode: auditValue(product.barcode),
          description: auditValue(product.description),
          price: auditValue(product.price),
          stock: auditValue(product.stock),
          categoryId: auditValue(product.categoryId),
        },
      } as Prisma.InputJsonValue,
      fields: fields.length > 0 ? fields : undefined,
    });

    return NextResponse.json(product);
  } catch (error) {
    console.error(`Error en PUT /api/productos/${id}:`, error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return NextResponse.json(
          { error: "Ya existe un producto con ese código de barras" },
          { status: 409 }
        );
      }
      if (error.code === "P2025") {
        return NextResponse.json({ error: "Producto no encontrado" }, { status: 404 });
      }
    }
    return NextResponse.json({ error: "Error al actualizar producto" }, { status: 500 });
  }
}

// DELETE /api/productos/[id]
export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get("sp_session_id")?.value ?? "";
    const sessionId = Number(raw);
    const session = await getSessionContextById(sessionId);
    const authId = Number(_req.headers.get("x-sp-authorization-id") ?? "");
    await assertHasPermissionOrAuthorization(
      session.userId,
      "producto_editar",
      authId,
      "producto_borrar",
    );

    const pid = Number(id);
    const before = await prisma.product.findUnique({ where: { id: pid } });
    if (!before) {
      return NextResponse.json({ error: "Producto no encontrado" }, { status: 404 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const [saleItemsCount, inventoryCount] = await Promise.all([
        tx.saleItem.count({ where: { productId: pid } }),
        tx.inventoryMovement.count({ where: { productId: pid } }),
      ]);
      const hasHistory = saleItemsCount + inventoryCount > 0;

      if (hasHistory) {
        const product = await tx.product.update({
          where: { id: pid },
          data: { isActive: false },
          include: { category: { select: { id: true, code: true, name: true } } },
        });
        await createTxAudit(tx, {
          actorUserId: session.userId,
          action: "producto_desactivar",
          entityType: "product",
          entityId: pid,
          message: `Desactivacion producto id=${pid} nombre=${before.name} (ventas=${saleItemsCount}, movimientos=${inventoryCount})`,
          dataJson: {
            name: before.name,
            barcode: before.barcode,
            isActive: false,
            saleItems: saleItemsCount,
            inventoryMovements: inventoryCount,
            fields: [
              { fieldPath: "product.isActive", oldValue: String(before.isActive), newValue: "false" },
            ],
          },
        });
        return { deactivated: true, product };
      }

      const product = await tx.product.delete({
        where: { id: pid },
        include: { category: { select: { id: true, code: true, name: true } } },
      });
      await createTxAudit(tx, {
        actorUserId: session.userId,
        action: "producto_eliminar",
        entityType: "product",
        entityId: pid,
        message: `Eliminacion producto id=${pid} nombre=${before.name}`,
        dataJson: {
          deleted: {
            name: before.name,
            barcode: before.barcode,
            description: before.description,
            price: String(before.price),
            stock: before.stock,
          },
          fields: [
            { fieldPath: "product.name", oldValue: String(before.name), newValue: null },
            { fieldPath: "product.barcode", oldValue: before.barcode ? String(before.barcode) : null, newValue: null },
            { fieldPath: "product.price", oldValue: String(before.price), newValue: null },
            { fieldPath: "product.stock", oldValue: String(before.stock), newValue: null },
          ],
        },
      });
      return { deactivated: false, product };
    });

    if (result.deactivated) {
      return NextResponse.json({
        message: "Producto desactivado correctamente (conserva historial)",
        deactivated: true,
        product: result.product,
      });
    }
    return NextResponse.json({ message: "Producto eliminado correctamente", deactivated: false });
  } catch (error) {
    console.error(`Error en DELETE /api/productos/${id}:`, error);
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
      if (error.code === "P2025") {
        return NextResponse.json({ error: "Producto no encontrado" }, { status: 404 });
      }
    }
    return NextResponse.json({ error: "Error al eliminar producto" }, { status: 500 });
  }
}
