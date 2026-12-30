import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { cookies } from "next/headers";
import {
  AuthError,
  assertHasPermission,
  getEffectivePermissionCodes,
  getSessionContextById,
} from "@/lib/auth";
import { assertStoreAccess } from "@/lib/store-access";
import { computeShiftArqueoTotals } from "@/lib/shift-arqueo";
import { createTxAudit, money } from "@/lib/sale-service";
import { isSmtpConfigured, sendCorteEmail } from "@/lib/mailer";
import { formatCorteText } from "@/lib/ticket-format";

type Params = { params: Promise<{ id: string }> };

/** Cerrar turno: el cajero cierra el propio; supervisor/admin con turno_arqueo puede cerrar el de otro. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const shiftId = Number(id);
    if (!Number.isFinite(shiftId)) {
      return NextResponse.json({ error: "ID invalido" }, { status: 400 });
    }

    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);

    const body = (await request.json()) as { closingCashAmount?: number };
    const closingCashAmount =
      body?.closingCashAmount !== undefined && body?.closingCashAmount !== null
        ? Number(body.closingCashAmount)
        : NaN;
    if (!Number.isFinite(closingCashAmount) || closingCashAmount < 0) {
      return NextResponse.json(
        { error: "closingCashAmount es obligatorio y debe ser un numero >= 0" },
        { status: 400 },
      );
    }

    const shift = await prisma.shift.findUnique({
      where: { id: shiftId },
      include: {
        user: { select: { id: true, username: true, displayName: true } },
        terminal: { select: { id: true, code: true, name: true } },
        store: { select: { id: true, code: true, name: true } },
      },
    });

    if (!shift) {
      return NextResponse.json({ error: "Turno no encontrado" }, { status: 404 });
    }
    if (shift.status !== "OPEN") {
      return NextResponse.json({ error: "El turno ya esta cerrado" }, { status: 409 });
    }

    const perms = await getEffectivePermissionCodes(session.userId);
    const canArqueo = perms.has("turno_arqueo");
    const isOwner = shift.userId === session.userId;

    if (isOwner) {
      await assertHasPermission(session.userId, "turno_cerrar");
    } else if (canArqueo) {
      await assertHasPermission(session.userId, "turno_arqueo");
    } else {
      return NextResponse.json(
        { error: "Solo puedes cerrar tu propio turno o necesitas permiso de arqueo" },
        { status: 403 },
      );
    }

    await assertStoreAccess(session.userId, shift.storeId);

    const now = new Date();
    const arqueo = await computeShiftArqueoTotals(shiftId);
    const expectedCashInDrawer = arqueo.expectedCashInDrawer;
    /** Contado en caja vs efectivo esperado (apertura + ventas en efectivo). */
    const difference = closingCashAmount - expectedCashInDrawer;

    const counted = money(closingCashAmount);
    const expected = money(expectedCashInDrawer);
    const diff = money(counted.minus(expected));

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.shift.update({
        where: { id: shiftId },
        data: {
          status: "CLOSED",
          closedAt: now,
          closingCashAmount: counted,
          expectedCash: expected,
          countedCash: counted,
          differenceCash: diff,
          closedByUserId: session.userId,
        },
        include: {
          user: { select: { id: true, username: true, displayName: true } },
          terminal: { select: { id: true, code: true, name: true } },
          store: { select: { id: true, code: true, name: true } },
        },
      });

      await tx.authSession.updateMany({
        where: { shiftId },
        data: { shiftId: null },
      });

      await createTxAudit(tx, {
        actorUserId: session.userId,
        shiftId: row.id,
        action: "turno_cerrar",
        entityType: "shift",
        entityId: row.id,
        message: `Cierre turno id=${row.id} diferencia_arqueo=${diff.toFixed(2)}`,
        dataJson: {
          shiftOwnerUserId: shift.userId,
          closedByUserId: session.userId,
          supervisorClose: !isOwner,
          openingCashAmount: String(shift.openingCashAmount),
          salesCash: arqueo.salesCash.toFixed(2),
          salesCard: arqueo.salesCard.toFixed(2),
          salesTransfer: arqueo.salesTransfer.toFixed(2),
          salesVale: arqueo.salesVale.toFixed(2),
          salesCredit: arqueo.salesCredit.toFixed(2),
          cashMovementsNet: arqueo.cashMovementsNet.toFixed(2),
          expectedCashInDrawer: expected.toFixed(2),
          closingCashAmount: counted.toFixed(2),
          differenceArqueo: diff.toFixed(2),
        },
      });
      return row;
    });

    if (isSmtpConfigured()) {
      void sendCorteEmail({
        subject: `Corte de turno #${updated.id}`,
        text: formatCorteText(updated, arqueo, 48),
      }).catch(() => undefined);
    }

    return NextResponse.json({
      shift: updated,
      report: {
        openingCashAmount: arqueo.openingCash,
        salesCash: arqueo.salesCash,
        salesCard: arqueo.salesCard,
        salesTotal: arqueo.salesTotal,
        salesTransfer: arqueo.salesTransfer,
        salesVale: arqueo.salesVale,
        salesCredit: arqueo.salesCredit,
        cashMovementsNet: arqueo.cashMovementsNet,
        expectedCashInDrawer,
        closingCashAmount,
        difference,
        closedAt: updated.closedAt?.toISOString() ?? null,
      },
    });
  } catch (error) {
    console.error("Error en PATCH /api/turnos/[id]/cerrar:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al cerrar turno" }, { status: 500 });
  }
}
