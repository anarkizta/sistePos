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
  money,
} from "@/lib/sale-service";
import { CAJA_MOVIMIENTO_KEY } from "@/app/api/configuracion/caja/route";

type Params = { params: Promise<{ id: string }> };

async function loadShift(shiftId: number) {
  return prisma.shift.findUnique({
    where: { id: shiftId },
    include: {
      user: { select: { id: true, username: true, displayName: true } },
      terminal: { select: { id: true, code: true, name: true } },
      store: { select: { id: true, code: true, name: true } },
    },
  });
}

async function assertShiftAccess(userId: number, shift: NonNullable<Awaited<ReturnType<typeof loadShift>>>) {
  const perms = await getEffectivePermissionCodes(userId);
  const isOwner = shift.userId === userId;
  if (isOwner && perms.has("turno_cerrar")) return perms;
  if (perms.has("turno_arqueo")) return perms;
  throw new AuthError("Sin permiso para operar movimientos de este turno", 403);
}

export async function GET(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const shiftId = Number(id);
    if (!Number.isFinite(shiftId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    const cookieStore = await cookies();
    const session = await getSessionContextById(Number(cookieStore.get("sp_session_id")?.value ?? ""));

    const shift = await loadShift(shiftId);
    if (!shift) return NextResponse.json({ error: "Turno no encontrado" }, { status: 404 });
    await assertStoreAccess(session.userId, shift.storeId);
    await assertShiftAccess(session.userId, shift);

    const movements = await prisma.cashMovement.findMany({
      where: { shiftId },
      orderBy: { id: "desc" },
      include: { user: { select: { id: true, username: true, displayName: true } } },
    });
    return NextResponse.json(movements);
  } catch (error) {
    console.error("Error en GET /api/turnos/[id]/movimientos:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al listar movimientos de caja" }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const shiftId = Number(id);
    if (!Number.isFinite(shiftId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    const cookieStore = await cookies();
    const session = await getSessionContextById(Number(cookieStore.get("sp_session_id")?.value ?? ""));

    const body = (await request.json()) as {
      type?: string;
      amount?: number | string;
      reason?: string;
      authorizationId?: number | null;
      clientMutationId?: unknown;
    };
    const type = body?.type === "ENTRADA" || body?.type === "SALIDA" ? body.type : null;
    const amount = body?.amount !== undefined && body?.amount !== null ? money(String(body.amount)) : null;
    const reason = body?.reason ? String(body.reason).trim() : "";
    const clientMutationId = body.clientMutationId != null && String(body.clientMutationId).trim() !== "" ? String(body.clientMutationId).trim().slice(0, 80) : null;
    if (!type) return NextResponse.json({ error: "type debe ser ENTRADA o SALIDA" }, { status: 400 });
    if (!amount || amount.lte(0)) {
      return NextResponse.json({ error: "amount debe ser mayor que 0" }, { status: 400 });
    }
    if (reason.length < 3) {
      return NextResponse.json({ error: "El motivo es obligatorio" }, { status: 400 });
    }

    const shift = await loadShift(shiftId);
    if (!shift) return NextResponse.json({ error: "Turno no encontrado" }, { status: 404 });
    if (shift.status !== "OPEN") {
      return NextResponse.json({ error: "Solo se registran movimientos en un turno abierto" }, { status: 409 });
    }
    await assertStoreAccess(session.userId, shift.storeId);
    await assertShiftAccess(session.userId, shift);

    const setting = await prisma.appSetting.findUnique({ where: { key: CAJA_MOVIMIENTO_KEY } });
    const requiereAutorizacion = setting?.value === "true";

    const movement = await prisma.$transaction(async (tx) => {
      if (clientMutationId) {
        const existing = await tx.cashMovement.findUnique({ where: { clientMutationId } });
        if (existing) {
          if (existing.shiftId !== shiftId) throw new HttpError("clientMutationId ya usado por otro turno", 400);
          return { movement: existing, duplicate: true };
        }
      }
      let supervisorUserId: number | null = null;
      let usedAuthorizationId: number | null = null;
      if (requiereAutorizacion) {
        const result = await assertSupervisorOrAuthorization(
          tx,
          session.userId,
          "turno_arqueo",
          body.authorizationId ?? null,
          `CAJA_MOVIMIENTO:${shiftId}:${type}`,
        );
        supervisorUserId = result.supervisorUserId;
        usedAuthorizationId = result.usedAuthorizationId;
      }

      const created = await tx.cashMovement.create({
        data: {
          businessId: shift.businessId ?? null,
          storeId: shift.storeId,
          terminalId: shift.terminalId,
          shiftId,
          userId: session.userId,
          type,
          amount,
          reason,
          authorizationId: usedAuthorizationId,
          clientMutationId,
        },
        include: { user: { select: { id: true, username: true, displayName: true } } },
      });

      await createTxAudit(tx, {
        actorUserId: session.userId,
        shiftId,
        action: "caja_movimiento",
        entityType: "cash_movement",
        entityId: created.id,
        message: `Movimiento ${type} ${amount.toString()} — ${reason}`,
        dataJson: {
          type,
          amount: amount.toString(),
          clientMutationId,
          reason,
          supervisorUserId,
          usedAuthorizationId,
        } as Prisma.InputJsonValue,
      });

      return { movement: created, duplicate: false };
    });

    return NextResponse.json(movement.movement, { status: movement.duplicate ? 200 : 201 });
  } catch (error) {
    console.error("Error en POST /api/turnos/[id]/movimientos:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null, supervisorRequired: true },
        { status: error.status },
      );
    }
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Error al registrar movimiento de caja" }, { status: 500 });
  }
}
