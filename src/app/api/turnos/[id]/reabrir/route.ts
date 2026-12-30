import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import {
  AuthError,
  getEffectivePermissionCodes,
  getSessionContextById,
} from "@/lib/auth";
import { assertStoreAccess } from "@/lib/store-access";
import {
  HttpError,
  assertSupervisorOrAuthorization,
  createTxAudit,
} from "@/lib/sale-service";

type Params = { params: Promise<{ id: string }> };

/** Reabrir un turno cerrado. Requiere turno_arqueo o autorización de supervisor de un solo uso. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const shiftId = Number(id);
    if (!Number.isFinite(shiftId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    const cookieStore = await cookies();
    const session = await getSessionContextById(Number(cookieStore.get("sp_session_id")?.value ?? ""));

    const body = (await request.json().catch(() => ({}))) as { authorizationId?: number | null };
    const authorizationId = body?.authorizationId ?? null;

    const shift = await prisma.shift.findUnique({ where: { id: shiftId } });
    if (!shift) return NextResponse.json({ error: "Turno no encontrado" }, { status: 404 });
    if (shift.status !== "CLOSED") {
      return NextResponse.json({ error: "Solo se puede reabrir un turno cerrado" }, { status: 409 });
    }
    await assertStoreAccess(session.userId, shift.storeId);

    const perms = await getEffectivePermissionCodes(session.userId);
    const hasArqueo = perms.has("turno_arqueo");

    const updated = await prisma.$transaction(async (tx) => {
      let supervisorUserId: number | null = session.userId;
      if (!hasArqueo) {
        const result = await assertSupervisorOrAuthorization(
          tx,
          session.userId,
          "turno_arqueo",
          authorizationId,
          `TURNO_REABRIR:${shiftId}`,
        );
        supervisorUserId = result.supervisorUserId;
      }

      const openInTerminal = await tx.shift.findFirst({
        where: { terminalId: shift.terminalId, status: "OPEN", id: { not: shiftId } },
        select: { id: true },
      });
      if (openInTerminal) {
        throw new HttpError(`Ya hay un turno abierto en esta caja (id=${openInTerminal.id})`, 409);
      }

      const reopened = await tx.shift.update({
        where: { id: shiftId },
        data: {
          status: "OPEN",
          closedAt: null,
          closingCashAmount: null,
          expectedCash: null,
          countedCash: null,
          differenceCash: null,
          closedByUserId: null,
          extendedUntil: null,
          activeTerminalId: shift.terminalId,
        },
        include: {
          user: { select: { id: true, username: true, displayName: true } },
          terminal: { select: { id: true, code: true, name: true } },
          store: { select: { id: true, code: true, name: true } },
        },
      });

      await createTxAudit(tx, {
        actorUserId: session.userId,
        shiftId,
        action: "turno_reabrir",
        entityType: "shift",
        entityId: shiftId,
        message: `Reapertura turno id=${shiftId}`,
        dataJson: {
          supervisorUserId,
          previousClosedAt: shift.closedAt?.toISOString() ?? null,
          previousDifferenceCash: shift.differenceCash ? String(shift.differenceCash) : null,
        } as Prisma.InputJsonValue,
      });

      return reopened;
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error en PATCH /api/turnos/[id]/reabrir:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null, supervisorRequired: true },
        { status: error.status },
      );
    }
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Ya hay un turno abierto en esta caja" }, { status: 409 });
    }
    return NextResponse.json({ error: "Error al reabrir turno" }, { status: 500 });
  }
}
