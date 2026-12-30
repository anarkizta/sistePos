import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { cookies } from "next/headers";
import { getSessionContextById } from "@/lib/auth";
import { assertHasPermission } from "@/lib/auth";
import { assertStoreAccess } from "@/lib/store-access";
import { AuthError } from "@/lib/auth";
import { HttpError, dec } from "@/lib/sale-service";

// GET /api/inventario/bajos?storeId=... -> productos bajo el mínimo e inventario negativo
// equivalentes: stockQuantity < minStock (cuando hay mínimo) o stockQuantity < 0.
export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    await assertHasPermission(session.userId, "inventario_consultar");

    const { searchParams } = new URL(request.url);
    const storeIdParam = Number(searchParams.get("storeId"));
    const storeId = Number.isFinite(storeIdParam) && storeIdParam > 0 ? storeIdParam : session.storeId;
    if (!storeId) {
      throw new HttpError("Selecciona una sucursal para ver el inventario.", 400);
    }
    await assertStoreAccess(session.userId, storeId);

    const rows = await prisma.storeProduct.findMany({
      where: { storeId },
      include: {
        product: {
          select: { id: true, barcode: true, name: true, isActive: true, category: { select: { id: true, name: true } } },
        },
      },
      orderBy: { stockQuantity: "asc" },
    });

    const bajos = rows
      .map((sp) => {
        const stock = dec(sp.stockQuantity);
        const minStock = sp.minStock === null ? null : dec(sp.minStock);
        const bajoMinimo = minStock !== null && stock.lessThan(minStock);
        const negativo = stock.lessThan(0);
        return {
          storeProductId: sp.id,
          productId: sp.productId,
          storeId: sp.storeId,
          barcode: sp.product.barcode,
          name: sp.product.name,
          category: sp.product.category,
          isActive: sp.product.isActive,
          stockQuantity: stock.toString(),
          minStock: minStock === null ? null : minStock.toString(),
          maxStockRef: sp.maxStockRef === null ? null : dec(sp.maxStockRef).toString(),
          salePrice: sp.salePrice.toString(),
          bajoMinimo,
          negativo,
          sobreMaximoRef: sp.maxStockRef !== null && stock.greaterThan(sp.maxStockRef),
        };
      })
      .filter((r) => r.bajoMinimo || r.negativo);

    return NextResponse.json({ storeId, count: bajos.length, productos: bajos });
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
    console.error("[inventario/bajos] GET error:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
