import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import {
  AuthError,
  assertHasPermission,
  getEffectivePermissionCodes,
  getSessionContextById,
} from "@/lib/auth";
import { createAuditEvent } from "@/lib/audit";

export const CAJA_MOVIMIENTO_KEY = "caja.movimiento.requiere_autorizacion";

async function isSupervisorOrAdmin(userId: number): Promise<boolean> {
  const perms = await getEffectivePermissionCodes(userId);
  if (perms.has("usuario_editar")) return true;
  const rows = await prisma.userRole.findMany({
    where: { userId },
    select: { role: { select: { code: true } } },
  });
  return rows.some((r) => ["ADMIN", "SUPERVISOR", "ADMINISTRADOR"].includes(r.role.code.toUpperCase()));
}

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    const perms = await getEffectivePermissionCodes(session.userId);
    if (!perms.has("turno_cerrar") && !perms.has("turno_arqueo") && !perms.has("usuario_editar")) {
      return NextResponse.json({ error: "Sin permiso para ver configuración de caja" }, { status: 403 });
    }

    const setting = await prisma.appSetting.findUnique({ where: { key: CAJA_MOVIMIENTO_KEY } });
    return NextResponse.json({
      key: CAJA_MOVIMIENTO_KEY,
      requiereAutorizacionMovimiento: setting?.value === "true",
      canEdit: await isSupervisorOrAdmin(session.userId),
    });
  } catch (error) {
    console.error("Error en GET /api/configuracion/caja:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al obtener configuración de caja" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    if (!(await isSupervisorOrAdmin(session.userId))) {
      await assertHasPermission(session.userId, "usuario_editar");
    }

    const body = (await request.json()) as { requiereAutorizacionMovimiento?: boolean };
    if (typeof body?.requiereAutorizacionMovimiento !== "boolean") {
      return NextResponse.json(
        { error: "requiereAutorizacionMovimiento es obligatorio (true/false)" },
        { status: 400 },
      );
    }

    const before = await prisma.appSetting.findUnique({ where: { key: CAJA_MOVIMIENTO_KEY } });
    const setting = await prisma.appSetting.upsert({
      where: { key: CAJA_MOVIMIENTO_KEY },
      update: { value: String(body.requiereAutorizacionMovimiento) },
      create: { key: CAJA_MOVIMIENTO_KEY, value: String(body.requiereAutorizacionMovimiento) },
    });

    await createAuditEvent({
      actorUserId: session.userId,
      action: "config_caja_movimiento",
      entityType: "app_setting",
      entityId: setting.id,
      message: `Movimientos de caja requieren autorización=${setting.value}`,
      dataJson: {
        before: before?.value ?? null,
        after: setting.value,
      } as Prisma.InputJsonValue,
    });

    return NextResponse.json({
      key: CAJA_MOVIMIENTO_KEY,
      requiereAutorizacionMovimiento: setting.value === "true",
    });
  } catch (error) {
    console.error("Error en PATCH /api/configuracion/caja:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al guardar configuración de caja" }, { status: 500 });
  }
}
