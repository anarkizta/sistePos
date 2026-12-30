import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import {
  AuthError,
  assertHasAnyPermission,
  getEffectivePermissionCodes,
  getSessionContextById,
} from "@/lib/auth";
import { assertStoreAccess } from "@/lib/store-access";
import {
  HttpError,
  applyStockDelta,
  assertSupervisorOrAuthorization,
  createTxAudit,
  dec,
  money,
  qtyDec,
} from "@/lib/sale-service";
import { createPendingCreditNote } from "@/lib/fiscal";

type Params = { params: Promise<{ id: string }> };

type ActionBody = {
  action?: string;
  reason?: string;
  authorizationId?: number | null;
  refundMethod?: string | null;
  items?: Array<{ saleItemId?: number | string; quantity?: number | string }>;
};

const REFUND_METHODS = ["EFECTIVO", "TARJETA", "TRANSFERENCIA", "VALE"] as const;

function serializeSale(sale: Awaited<ReturnType<typeof loadSaleForAccess>>) {
  if (!sale) return null;
  return {
    id: sale.id,
    folio: sale.folio,
    status: sale.status,
    source: sale.source,
    clientMutationId: sale.clientMutationId,
    customerId: sale.customerId,
    customer: sale.customer,
    totalAmount: String(sale.totalAmount),
    paymentMethod: sale.paymentMethod,
    subtotalNet: sale.subtotalNet == null ? null : String(sale.subtotalNet),
    exemptAmount: String(sale.exemptAmount),
    taxAmount: String(sale.taxAmount),
    discountAmount: String(sale.discountAmount),
    paidAmount: sale.paidAmount == null ? null : String(sale.paidAmount),
    balanceAmount: String(sale.balanceAmount),
    createdAt: sale.createdAt.toISOString(),
    completedAt: sale.completedAt ? sale.completedAt.toISOString() : null,
    cancelledAt: sale.cancelledAt ? sale.cancelledAt.toISOString() : null,
    cancellationReason: sale.cancellationReason,
    user: sale.user,
    shift: {
      id: sale.shift.id,
      status: sale.shift.status,
      openedAt: sale.shift.openedAt.toISOString(),
      store: sale.shift.store,
      terminal: sale.shift.terminal,
      cashier: sale.shift.user,
    },
    items: sale.items.map((i) => ({
      id: i.id,
      storeProductId: i.storeProductId,
      productId: i.productId,
      productCode: i.productCode,
      productName: i.productName,
      quantity: String(i.quantity),
      unitPrice: String(i.unitPrice),
      netUnitPrice: String(i.netUnitPrice),
      taxUnitAmount: String(i.taxUnitAmount),
      taxExempt: i.taxExempt,
      costUnit: String(i.costUnit),
      discountAmount: String(i.discountAmount),
      priceRule: i.priceRule,
      returnedQuantity: String(i.returnedQuantity),
    })),
    payments: sale.payments.map((p) => ({
      id: p.id,
      method: p.method,
      amount: String(p.amount),
      comment: p.comment,
      reference: p.reference,
    })),
    returns: sale.returns.map((r) => ({
      id: r.id,
      reason: r.reason,
      refundMethod: r.refundMethod,
      totalAmount: String(r.totalAmount),
      createdAt: r.createdAt.toISOString(),
      items: r.items.map((i) => ({
        id: i.id,
        saleItemId: i.saleItemId,
        productName: i.productName,
        quantity: String(i.quantity),
        unitPrice: String(i.unitPrice),
      })),
    })),
  };
}

async function loadSaleForAccess(saleId: number) {
  return prisma.sale.findUnique({
    where: { id: saleId },
    include: {
      user: { select: { id: true, username: true, displayName: true } },
      customer: { select: { id: true, name: true, rut: true } },
      shift: {
        include: {
          store: { select: { id: true, code: true, name: true, businessId: true } },
          terminal: { select: { id: true, code: true, name: true } },
          user: { select: { id: true, username: true, displayName: true } },
        },
      },
      items: { orderBy: { id: "asc" } },
      payments: { orderBy: { id: "asc" } },
      returns: { include: { items: true }, orderBy: { id: "desc" } },
    },
  });
}

async function getAuthorizedSaleContext(saleId: number) {
  const cookieStore = await cookies();
  const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
  const session = await getSessionContextById(sessionId);
  await assertHasAnyPermission(session.userId, ["venta_cobrar", "turno_cerrar", "turno_arqueo"]);
  const perms = await getEffectivePermissionCodes(session.userId);

  const sale = await loadSaleForAccess(saleId);
  if (!sale) return { session, sale: null, perms };

  await assertStoreAccess(session.userId, sale.shift.storeId);

  const isOwnerShift = sale.shift.userId === session.userId;
  const canArqueo = perms.has("turno_arqueo");
  const canViewOwn = isOwnerShift && (perms.has("venta_cobrar") || perms.has("turno_cerrar"));
  if (!canArqueo && !canViewOwn) {
    const err = new AuthError("No autorizado", 403);
    throw err;
  }
  return { session, sale, perms };
}

/** Detalle de una venta (para ticket/imprimir y acciones posteriores). */
export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const saleId = Number(id);
    if (!Number.isFinite(saleId)) {
      return NextResponse.json({ error: "ID invalido" }, { status: 400 });
    }

    const { sale } = await getAuthorizedSaleContext(saleId);
    if (!sale) {
      return NextResponse.json({ error: "Venta no encontrada" }, { status: 404 });
    }
    return NextResponse.json(serializeSale(sale));
  } catch (error) {
    console.error("Error en GET /api/ventas/[id]:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al obtener venta" }, { status: 500 });
  }
}

function parseQty(value: unknown, field: string) {
  try {
    const q = qtyDec(dec(String(value ?? "")));
    if (!q.isFinite() || q.lte(0)) throw new Error("invalid");
    return q;
  } catch {
    throw new HttpError(`${field} debe ser un numero mayor a 0`, 400);
  }
}

/**
 * Acciones sobre una venta: CANCEL anula toda la venta con supervisor;
 * RETURN registra una devolucion parcial/total, devuelve stock y reembolso.
 */
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const saleId = Number(id);
    if (!Number.isFinite(saleId)) {
      return NextResponse.json({ error: "ID invalido" }, { status: 400 });
    }

    const { session, sale: saleBefore } = await getAuthorizedSaleContext(saleId);
    if (!saleBefore) {
      return NextResponse.json({ error: "Venta no encontrada" }, { status: 404 });
    }
    if (saleBefore.status === "CANCELLED" || saleBefore.status === "RETURNED") {
      return NextResponse.json({ error: "La venta ya esta cerrada y no admite esta accion" }, { status: 409 });
    }

    let body: ActionBody;
    try {
      body = (await request.json()) as ActionBody;
    } catch {
      return NextResponse.json({ error: "JSON invalido" }, { status: 400 });
    }

    const action = String(body.action ?? "").toUpperCase();
    if (action !== "CANCEL" && action !== "RETURN") {
      return NextResponse.json({ error: "action debe ser CANCEL o RETURN" }, { status: 400 });
    }
    const reason = String(body.reason ?? "").trim().slice(0, 255);
    if (!reason) {
      return NextResponse.json({ error: "El motivo es obligatorio" }, { status: 400 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUnique({
        where: { id: saleId },
        include: {
          items: { orderBy: { id: "asc" } },
          shift: { select: { id: true, storeId: true, terminalId: true } },
        },
      });
      if (!sale) throw new HttpError("Venta no encontrada", 404);
      if (sale.status === "CANCELLED" || sale.status === "RETURNED") {
        throw new HttpError("La venta ya esta cerrada y no admite esta accion", 409);
      }

      const authorizationId =
        body.authorizationId != null && Number.isFinite(Number(body.authorizationId))
          ? Number(body.authorizationId)
          : null;

      const authz = await assertSupervisorOrAuthorization(
        tx,
        session.userId,
        "venta_anular",
        authorizationId,
        action === "CANCEL" ? "SALE_CANCEL" : "SALE_RETURN",
      );

      const storeId = sale.storeId ?? sale.shift.storeId;
      const businessId = sale.businessId ?? null;

      if (action === "CANCEL") {
        for (const item of sale.items) {
          const restoreQty = qtyDec(dec(String(item.quantity)).sub(dec(String(item.returnedQuantity))));
          if (restoreQty.gt(0)) {
            await applyStockDelta(tx, {
              storeId,
              productId: item.productId ?? 0,
              storeProductId: item.storeProductId,
              businessId,
              delta: restoreQty,
              type: "AJUSTE",
              unitCost: dec(String(item.costUnit)),
              userId: session.userId,
              shiftId: sale.shiftId,
              saleId: sale.id,
              referenceType: "SALE_CANCEL",
              referenceId: sale.id,
              notes: `Anulacion venta folio ${sale.folio ?? sale.id}: ${reason}`,
            });
          }
        }

        // Reversa de credito si la venta habia quedado a credito.
        const charges = await tx.creditLedgerEntry.findMany({
          where: { saleId: sale.id, type: "CARGO" },
          select: { amount: true },
        });
        const creditCharged = charges.reduce((acc, c) => acc.add(dec(String(c.amount))), dec(0));
        if (creditCharged.gt(0) && sale.customerId) {
          const customer = await tx.customer.findUnique({
            where: { id: sale.customerId },
            select: { id: true, credit: true },
          });
          if (customer) {
            const newBalance = money(dec(String(customer.credit ?? 0)).sub(creditCharged));
            await tx.customer.update({ where: { id: customer.id }, data: { credit: newBalance } });
            await tx.creditLedgerEntry.create({
              data: {
                customerId: customer.id,
                type: "REVERSA",
                amount: money(creditCharged.neg()),
                balanceAfter: newBalance,
                saleId: sale.id,
                appliedSaleId: sale.id,
                createdByUserId: session.userId,
                notes: `Anulacion venta folio ${sale.folio ?? sale.id}`,
              },
            });
          }
        }

        const cancelled = await tx.sale.update({
          where: { id: sale.id },
          data: {
            status: "CANCELLED",
            cancelledAt: new Date(),
            cancelledByUserId: session.userId,
            cancellationReason: reason,
            balanceAmount: money(0),
          },
        });

        await createTxAudit(tx, {
          actorUserId: session.userId,
          shiftId: sale.shiftId,
          action: "VENTA_ANULAR",
          entityType: "Sale",
          entityId: sale.id,
          message: `Anulacion venta folio ${sale.folio ?? sale.id}`,
          dataJson: {
            reason,
            supervisorUserId: authz.supervisorUserId,
            usedAuthorizationId: authz.usedAuthorizationId,
          },
        });
        return cancelled;
      }

      // RETURN
      const refundMethodRaw = body.refundMethod ? String(body.refundMethod).toUpperCase() : null;
      const refundMethod =
        refundMethodRaw && (REFUND_METHODS as readonly string[]).includes(refundMethodRaw)
          ? (refundMethodRaw as (typeof REFUND_METHODS)[number])
          : null;
      if (refundMethodRaw && !refundMethod) {
        throw new HttpError("refundMethod invalido", 400);
      }
      if (!Array.isArray(body.items) || body.items.length === 0) {
        throw new HttpError("La devolucion requiere al menos un producto", 400);
      }

      const qtyByItem = new Map<number, ReturnType<typeof qtyDec>>();
      for (const [idx, raw] of body.items.entries()) {
        const itemId = Number(raw.saleItemId);
        if (!Number.isFinite(itemId)) throw new HttpError(`items[${idx}].saleItemId invalido`, 400);
        const q = parseQty(raw.quantity, `items[${idx}].quantity`);
        qtyByItem.set(itemId, qtyDec((qtyByItem.get(itemId) ?? dec(0)).add(q)));
      }

      const itemById = new Map(sale.items.map((i) => [i.id, i]));
      type ReturnLine = {
        item: (typeof sale.items)[number];
        quantity: ReturnType<typeof qtyDec>;
        refundUnit: ReturnType<typeof money>;
        lineRefund: ReturnType<typeof money>;
      };
      const returnLines: ReturnLine[] = [];
      let returnTotal = dec(0);

      for (const [itemId, q] of qtyByItem.entries()) {
        const item = itemById.get(itemId);
        if (!item) throw new HttpError(`Linea de venta no encontrada: ${itemId}`, 400);
        const remaining = dec(String(item.quantity)).sub(dec(String(item.returnedQuantity)));
        if (q.gt(remaining)) {
          throw new HttpError(
            `No se puede devolver ${q.toFixed(3)} de "${item.productName}"; quedan ${remaining.toFixed(3)}`,
            400,
          );
        }
        const unitDiscount = dec(String(item.quantity)).gt(0)
          ? dec(String(item.discountAmount)).div(dec(String(item.quantity)))
          : dec(0);
        const refundUnit = money(Math.max(0, dec(String(item.unitPrice)).sub(unitDiscount).toNumber()));
        const lineRefund = money(dec(String(refundUnit)).mul(q));
        returnTotal = returnTotal.add(lineRefund);
        returnLines.push({ item, quantity: q, refundUnit, lineRefund });
      }
      returnTotal = money(returnTotal);
      if (returnTotal.lt(0)) throw new HttpError("El total de devolucion no puede ser negativo", 400);

      const saleReturn = await tx.saleReturn.create({
        data: {
          businessId,
          storeId,
          saleId: sale.id,
          cashierUserId: session.userId,
          supervisorUserId: authz.supervisorUserId,
          authorizationId: authz.usedAuthorizationId,
          reason,
          refundMethod: refundMethod as never,
          totalAmount: returnTotal,
        },
      });

            const originalFiscal = await tx.fiscalDocument.findFirst({
        where: { saleId: sale.id, type: { in: ["BOLETA", "FACTURA"] } },
        orderBy: { createdAt: "desc" },
      });
      let creditTax = dec(0);
      let creditExempt = dec(0);
      for (const line of returnLines) {
        const gross = dec(String(line.item.unitPrice));
        const factor = gross.gt(0) ? dec(String(line.refundUnit)).div(gross) : dec(0);
        if (!line.item.taxExempt) {
          creditTax = creditTax.add(money(dec(String(line.item.taxUnitAmount)).mul(line.quantity).mul(factor)));
        } else {
          creditExempt = creditExempt.add(line.lineRefund);
        }
      }
      const creditTaxAmount = money(creditTax);
      const creditExemptAmount = money(creditExempt);
      const creditNetAmount = money(Math.max(0, dec(String(returnTotal)).sub(creditTaxAmount).sub(creditExemptAmount).toNumber()));
      const creditNote = await createPendingCreditNote(tx, {
        saleReturnId: saleReturn.id,
        saleId: sale.id,
        businessId,
        storeId,
        relatedDocumentId: originalFiscal?.id ?? null,
        receiverRut: originalFiscal?.receiverRut ?? null,
        receiverName: originalFiscal?.receiverName ?? null,
        subtotalNet: creditNetAmount,
        exemptAmount: creditExemptAmount,
        taxAmount: creditTaxAmount,
        totalAmount: returnTotal,
      });

      const newReturnedByItem = new Map<number, ReturnType<typeof dec>>();
      for (const line of returnLines) {
        await tx.saleReturnItem.create({
          data: {
            saleReturnId: saleReturn.id,
            saleItemId: line.item.id,
            productId: line.item.productId,
            productCode: line.item.productCode,
            productName: line.item.productName,
            quantity: line.quantity,
            unitPrice: dec(String(line.item.unitPrice)),
            netUnitPrice: dec(String(line.item.netUnitPrice)),
            taxUnitAmount: dec(String(line.item.taxUnitAmount)),
            costUnit: dec(String(line.item.costUnit)),
          },
        });

        const newReturned = dec(String(line.item.returnedQuantity)).add(line.quantity);
        newReturnedByItem.set(line.item.id, newReturned);
        await tx.saleItem.update({
          where: { id: line.item.id },
          data: { returnedQuantity: newReturned },
        });

        await applyStockDelta(tx, {
          storeId,
          productId: line.item.productId ?? 0,
          storeProductId: line.item.storeProductId,
          businessId,
          delta: line.quantity,
          type: "DEVOLUCION",
          unitCost: dec(String(line.item.costUnit)),
          userId: session.userId,
          shiftId: sale.shiftId,
          saleId: sale.id,
          saleReturnId: saleReturn.id,
          referenceType: "SALE_RETURN",
          referenceId: saleReturn.id,
          notes: `Devolucion venta folio ${sale.folio ?? sale.id}`,
        });
      }

      const allReturned = sale.items.every((i) => {
        const returned = newReturnedByItem.get(i.id) ?? dec(String(i.returnedQuantity));
        return returned.gte(dec(String(i.quantity)));
      });

      // Si la venta estaba a credito, la devolucion reduce el saldo por cobrar.
      let creditReversal = dec(0);
      if (sale.customerId && dec(String(sale.balanceAmount)).gt(0) && returnTotal.gt(0)) {
        creditReversal = money(dec(String(sale.balanceAmount)).lt(returnTotal) ? dec(String(sale.balanceAmount)) : returnTotal);
        const customer = await tx.customer.findUnique({
          where: { id: sale.customerId },
          select: { id: true, credit: true },
        });
        if (customer && creditReversal.gt(0)) {
          const newBalance = money(dec(String(customer.credit ?? 0)).sub(creditReversal));
          await tx.customer.update({ where: { id: customer.id }, data: { credit: newBalance } });
          await tx.creditLedgerEntry.create({
            data: {
              customerId: customer.id,
              type: "REVERSA",
              amount: money(creditReversal.neg()),
              balanceAfter: newBalance,
              saleId: sale.id,
              appliedSaleId: sale.id,
              createdByUserId: session.userId,
              notes: `Devolucion venta folio ${sale.folio ?? sale.id}`,
            },
          });
        }
      }

      if (refundMethod === "EFECTIVO" && returnTotal.gt(0)) {
        await tx.cashMovement.create({
          data: {
            businessId,
            storeId,
            terminalId: sale.shift.terminalId,
            shiftId: sale.shiftId,
            userId: session.userId,
            type: "SALIDA",
            amount: money(returnTotal.neg()),
            reason: `Devolucion venta folio ${sale.folio ?? sale.id}`.slice(0, 200),
            authorizationId: authz.usedAuthorizationId,
            saleId: sale.id,
            saleReturnId: saleReturn.id,
          },
        });
      }

      const updatedSale = await tx.sale.update({
        where: { id: sale.id },
        data: {
          status: allReturned ? "RETURNED" : "PARTIALLY_RETURNED",
          balanceAmount: money(Math.max(0, dec(String(sale.balanceAmount)).sub(creditReversal).toNumber())),
        },
      });

      await createTxAudit(tx, {
        actorUserId: session.userId,
        shiftId: sale.shiftId,
        action: "VENTA_DEVOLVER",
        entityType: "Sale",
        entityId: sale.id,
        message: `Devolucion venta folio ${sale.folio ?? sale.id}`,
        dataJson: {
          saleReturnId: saleReturn.id,
          reason,
          refundMethod,
          totalAmount: returnTotal.toFixed(2),
          supervisorUserId: authz.supervisorUserId,
          usedAuthorizationId: authz.usedAuthorizationId,
          creditReversal: creditReversal.toFixed(2),
          creditNoteId: creditNote.id,
          creditNoteType: creditNote.type,
        },
      });
      return updatedSale;
    });

    void updated;
    const fresh = await loadSaleForAccess(saleId);
    return NextResponse.json(serializeSale(fresh));
  } catch (error) {
    console.error("Error en POST /api/ventas/[id]:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Error al aplicar accion a la venta" }, { status: 500 });
  }
}
