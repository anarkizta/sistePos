import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { cookies } from "next/headers";
import { AuthError, assertHasPermission, getSessionContextById } from "@/lib/auth";
import {
  HttpError,
  createTxAudit,
  dec,
  money,
  type DecimalValue,
} from "@/lib/sale-service";

type Params = { params: Promise<{ id: string }> };

function authError(error: AuthError) {
  return NextResponse.json(
    { error: error.message, requiredPermission: error.requiredPermission ?? null },
    { status: error.status },
  );
}

/**
 * POST /api/clientes/:id/abonos
 * Registra un abono en el libro inmutable de crédito.
 * Body: { amount, appliedSaleId?, applyToAll?, notes? }
 * - appliedSaleId: el abono queda dirigido a una venta a crédito.
 * - applyToAll=true (o sin appliedSaleId): abono al saldo general.
 * El saldo almacenado en Customer.credit legacy se mantiene como espejo.
 */
export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const customerId = Number(id);
    if (!Number.isFinite(customerId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    await assertHasPermission(session.userId, "cliente_gestionar");

    const body = (await request.json()) as {
      amount?: unknown;
      appliedSaleId?: unknown;
      applyToAll?: unknown;
      notes?: unknown;
      clientMutationId?: unknown;
    };

    if (
      body.amount === undefined ||
      body.amount === null ||
      String(body.amount).trim() === ""
    ) {
      return NextResponse.json({ error: "El monto del abono es obligatorio" }, { status: 400 });
    }

    const amount = money(body.amount as DecimalValue);
    if (amount.lte(0)) {
      return NextResponse.json({ error: "El monto del abono debe ser mayor que cero" }, { status: 400 });
    }

    const applyToAll = Boolean(body.applyToAll);
    const appliedSaleId =
      !applyToAll && body.appliedSaleId !== undefined && body.appliedSaleId !== null
        ? Number(body.appliedSaleId)
        : null;
    if (appliedSaleId !== null && !Number.isFinite(appliedSaleId)) {
      return NextResponse.json({ error: "appliedSaleId inválido" }, { status: 400 });
    }
    const notes =
      body.notes !== undefined && body.notes !== null && String(body.notes).trim() !== ""
    const clientMutationId = body.clientMutationId != null && String(body.clientMutationId).trim() !== "" ? String(body.clientMutationId).trim().slice(0, 80) : null;
        ? String(body.notes).trim()
        : null;

    const result = await prisma.$transaction(async (tx) => {
      if (clientMutationId) {
        const existing = await tx.creditLedgerEntry.findUnique({ where: { clientMutationId } });
        if (existing) {
          if (existing.customerId !== customerId) throw new HttpError("clientMutationId ya usado por otro cliente", 400);
          return { entry: existing, newBalance: money(existing.balanceAfter), duplicate: true };
        }
      }
      const customer = await tx.customer.findUnique({
        where: { id: customerId },
        select: { id: true, credit: true, businessId: true },
      });
      if (!customer) throw new HttpError("Cliente no encontrado", 404);

      if (appliedSaleId !== null) {
        const sale = await tx.sale.findUnique({
          where: { id: appliedSaleId },
          select: { id: true, customerId: true, status: true, balanceAmount: true },
        });
        if (!sale || sale.customerId !== customerId) {
          throw new HttpError("La venta indicada no pertenece al cliente", 400);
        }
        if (sale.status === "CANCELLED") {
          throw new HttpError("No se puede abonar a una venta cancelada", 409);
        }
      }

      const entries = await tx.creditLedgerEntry.findMany({
        where: { customerId },
        select: { amount: true },
      });
      const currentBalance = entries.reduce((sum, e) => sum.plus(dec(e.amount)), dec(0));
      const newBalance = money(currentBalance.minus(amount));

      const entry = await tx.creditLedgerEntry.create({
        data: {
          customerId,
          type: "ABONO",
          amount: amount.negated(),
          balanceAfter: newBalance,
          appliedSaleId,
          clientMutationId,
          createdByUserId: session.userId,
          notes,
        },
      });

      await tx.customer.update({
        where: { id: customerId },
        data: { credit: newBalance },
      });

      await createTxAudit(tx, {
        actorUserId: session.userId,
        shiftId: session.shiftId ?? undefined,
        action: "credito_abono",
        entityType: "credit_ledger_entry",
        entityId: entry.id,
        message: `Abono cliente id=${customerId} monto=${amount.toFixed(2)} saldo=${newBalance.toFixed(2)}`,
        dataJson: {
          customerId,
          amount: amount.toFixed(2),
          appliedSaleId,
          applyToAll,
          clientMutationId,
          balanceAfter: newBalance.toFixed(2),
        },
      });

      return { entry, newBalance, duplicate: false };
    });

    return NextResponse.json(
      {
        id: result.entry.id,
        customerId,
        type: result.entry.type,
        amount: money(result.entry.amount).abs().toFixed(2),
        appliedSaleId: result.entry.appliedSaleId,
        balanceAfter: result.newBalance.toFixed(2),
        createdAt: result.entry.createdAt.toISOString(),
      },
      { status: result.duplicate ? 200 : 201 },
    );
  } catch (error) {
    console.error("Error en POST /api/clientes/[id]/abonos:", error);
    if (error instanceof AuthError) return authError(error);
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Error al registrar el abono" }, { status: 500 });
  }
}
