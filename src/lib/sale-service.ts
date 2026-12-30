import { Prisma } from "@prisma/client";
import { AuthError } from "@/lib/auth";

export class HttpError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export type DecimalValue = Prisma.Decimal.Value;

export function dec(value: Prisma.Decimal.Value): Prisma.Decimal {
  return new Prisma.Decimal(value);
}

export function money(value: Prisma.Decimal.Value): Prisma.Decimal {
  return dec(value).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

export function qtyDec(value: Prisma.Decimal.Value): Prisma.Decimal {
  return dec(value).toDecimalPlaces(3, Prisma.Decimal.ROUND_HALF_UP);
}

export function splitTax(grossInput: Prisma.Decimal.Value, taxExempt: boolean) {
  const gross = money(grossInput);
  if (taxExempt) {
    return { net: money(0), exempt: gross, tax: money(0), gross };
  }
  const net = money(gross.div(dec("1.19")));
  const tax = money(gross.sub(net));
  return { net, exempt: money(0), tax, gross };
}

function supervisorRequired(permissionCode: string): AuthError {
  const err = new AuthError("No autorizado: requiere supervisor/administrador o autorización aprobada", 403);
  err.requiredPermission = permissionCode;
  return err;
}

export async function assertSupervisorOrAuthorization(
  tx: Prisma.TransactionClient,
  userId: number,
  permissionCode: string,
  authorizationId: number | null | undefined,
  usedAction: string,
): Promise<{ supervisorUserId: number | null; usedAuthorizationId: number | null }> {
  const roles = await tx.userRole.findMany({
    where: { userId },
    select: { role: { select: { code: true } } },
  });
  const codes = roles.map((r) => r.role.code.toUpperCase());
  if (codes.includes("ADMIN") || codes.includes("SUPERVISOR") || codes.includes("ADMINISTRADOR")) {
    return { supervisorUserId: userId, usedAuthorizationId: null };
  }

  if (!authorizationId || !Number.isFinite(authorizationId)) {
    throw supervisorRequired(permissionCode);
  }

  const auth = await tx.actionAuthorization.findFirst({
    where: {
      id: authorizationId,
      requestedByUserId: userId,
      permissionCode,
      status: "APPROVED",
      authorizedAt: { not: null },
      usedAt: null,
    },
    select: { id: true, authorizedByUserId: true },
  });
  if (!auth) throw supervisorRequired(permissionCode);

  await tx.actionAuthorization.update({
    where: { id: auth.id },
    data: { usedAt: new Date(), usedAction },
  });
  return { supervisorUserId: auth.authorizedByUserId ?? null, usedAuthorizationId: auth.id };
}

export async function createTxAudit(
  tx: Prisma.TransactionClient,
  input: {
    actorUserId: number;
    shiftId?: number | null;
    action: string;
    entityType: string;
    entityId: number | null;
    message?: string | null;
    dataJson?: Prisma.InputJsonValue | null;
  },
) {
  await tx.auditEvent.create({
    data: {
      actorUserId: input.actorUserId,
      shiftId: input.shiftId ?? null,
      result: "SUCCESS",
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      message: input.message ?? null,
      dataJson: input.dataJson ?? undefined,
    },
  });
}

export type StockDeltaInput = {
  storeId: number;
  productId: number;
  storeProductId?: number | null;
  businessId?: number | null;
  delta: Prisma.Decimal.Value;
  type:
    | "VENTA"
    | "DEVOLUCION"
    | "AJUSTE"
    | "COMPRA"
    | "APERTURA"
    | "MERMA"
    | "TRASPASO_ENTRADA"
    | "TRASPASO_SALIDA";
  unitCost: Prisma.Decimal.Value;
  userId?: number | null;
  shiftId?: number | null;
  saleId?: number | null;
  saleReturnId?: number | null;
  referenceType?: string | null;
  referenceId?: number | null;
  notes?: string | null;
};

/**
 * Aplica un delta de stock (+/-) sobre StoreProduct si existe; si no, sobre el
 * stock legacy del producto. Siempre deja kardex en InventoryMovement.
 */
export async function applyStockDelta(tx: Prisma.TransactionClient, input: StockDeltaInput) {
  const delta = qtyDec(input.delta);
  let storeProductId: number | null = null;
  let before: Prisma.Decimal;
  let after: Prisma.Decimal;

  let sp = null as { id: number; stockQuantity: unknown } | null;
  if (input.storeProductId) {
    sp = await tx.storeProduct.findUnique({ where: { id: input.storeProductId } });
  }
  if (!sp) {
    sp = await tx.storeProduct.findFirst({
      where: { storeId: input.storeId, productId: input.productId },
    });
  }

  if (sp) {
    storeProductId = sp.id;
    before = dec(String(sp.stockQuantity));
    after = qtyDec(before.add(delta));
    await tx.storeProduct.update({
      where: { id: sp.id },
      data: { stockQuantity: after },
    });
  } else {
    const product = await tx.product.findUnique({
      where: { id: input.productId },
      select: { stock: true },
    });
    if (!product) throw new HttpError(`Producto no encontrado: ${input.productId}`, 400);
    before = dec(product.stock);
    after = qtyDec(before.add(delta));
    await tx.product.update({
      where: { id: input.productId },
      data: { stock: after.toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toNumber() },
    });
  }

  await tx.inventoryMovement.create({
    data: {
      businessId: input.businessId ?? null,
      storeId: input.storeId,
      storeProductId,
      productId: input.productId,
      type: input.type,
      quantity: delta,
      stockBefore: before,
      stockAfter: after,
      unitCost: money(input.unitCost),
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      userId: input.userId ?? null,
      shiftId: input.shiftId ?? null,
      saleId: input.saleId ?? null,
      saleReturnId: input.saleReturnId ?? null,
      notes: input.notes ?? null,
    },
  });

  return { storeProductId, stockBefore: before, stockAfter: after };
}
