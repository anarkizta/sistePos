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
import { createTxAudit } from "@/lib/sale-service";

type Params = { params: Promise<{ id: string }> };

/** Extender la hora límite de un turno abierto, con registro en auditoría. */
export async function PATCH(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const shiftId = Number(id);
    if (!Number.isFinite(shiftId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }
    const cookieStore = await cookies();
    const session = await getSessionContextById(Number(cookieStore.get("sp_session_id")?.value ?? ""));

    const body = (await request.json()) as { extendedUntil?: string };
    const extendedUntil = body?.extendedUntil ? new Date(body.extendedUntil) : null;
    if (!extendedUntil || Number.isNaN(extendedUntil.getTime())) {
      return NextResponse.json({ error: "extendedUntil debe ser una fecha válida" }, { status: 400 });
    }

    const shift = await prisma.shift.findUnique({ where: { id: shiftId } });
    if (!shift) return NextResponse.json({ error: "Turno no encontrado" }, { status: 404 });
    if (shift.status !== "OPEN") {
      return NextResponse.json({ error: "Solo se extiende un turno abierto" }, { status: 409 });
    }
    if (extendedUntil.getTime() <= shift.openedAt.getTime()) {
      return NextResponse.json({ error: "La extensión debe ser posterior a la apertura" }, { status: 400 });
    }

    await assertStoreAccess(session.userId, shift.storeId);
    const perms = await getEffectivePermissionCodes(session.userId);
    const isOwner = shift.userId === session.userId;
    if (!((isOwner && perms.has("turno_cerrar")) || perms.has("turno_arqueo"))) {
      return NextResponse.json({ error: "Sin permiso para extender este turno" }, { status: 403 });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.shift.update({
        where: { id: shiftId },
        data: { extendedUntil },
        include: {
          user: { select: { id: true, username: true, displayName: true } },
          terminal: { select: { id: true, code: true, name: true } },
          store: { select: { id: true, code: true, name: true } },
        },
      });
      await createTxAudit(tx, {
        actorUserId: session.userId,
        shiftId,
        action: "turno_extender",
        entityType: "shift",
        entityId: shiftId,
        message: `Extensión turno id=${shiftId} hasta ${extendedUntil.toISOString()}`,
        dataJson: {
          previousExtendedUntil: shift.extendedUntil?.toISOString() ?? null,
          extendedUntil: extendedUntil.toISOString(),
        } as Prisma.InputJsonValue,
      });
      return row;
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error en PATCH /api/turnos/[id]/extender:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al extender turno" }, { status: 500 });
  }
}
