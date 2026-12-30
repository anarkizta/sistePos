import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { AuthError, assertHasPermission, getSessionContextById } from "@/lib/auth";
import { auditValue, createAuditEvent, diffFields } from "@/lib/audit";

type Params = { params: Promise<{ id: string }> };

type UpdateBody = {
  name?: string;
  isActive?: boolean;
};

function toCategoryCode(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return base.slice(0, 40) || "CATEGORIA";
}

export async function PUT(request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const categoryId = Number(id);
    if (!Number.isFinite(categoryId)) {
      return NextResponse.json({ error: "ID invalido" }, { status: 400 });
    }

    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    await assertHasPermission(session.userId, "categoria_gestionar");

    const before = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!before) {
      return NextResponse.json({ error: "Categoria no encontrada" }, { status: 404 });
    }

    const body = (await request.json()) as UpdateBody;
    const name = body.name !== undefined ? String(body.name).trim() : before.name;
    const isActive = body.isActive !== undefined ? Boolean(body.isActive) : before.isActive;

    if (!name) {
      return NextResponse.json({ error: "name no puede quedar vacio" }, { status: 400 });
    }

    // code interno autogenerado desde el nombre
    const code = toCategoryCode(name);

    const updated = await prisma.category.update({
      where: { id: categoryId },
      data: { code, name, isActive },
      select: { id: true, code: true, name: true, isActive: true, createdAt: true, updatedAt: true },
    });

    const beforeRec: Record<string, unknown> = {
      code: before.code,
      name: before.name,
      isActive: before.isActive,
    };
    const afterRec: Record<string, unknown> = {
      code: updated.code,
      name: updated.name,
      isActive: updated.isActive,
    };

    const fields = diffFields("category", ["code", "name", "isActive"], beforeRec, afterRec);

    await createAuditEvent({
      actorUserId: session.userId,
      action: "categoria_editar",
      entityType: "category",
      entityId: updated.id,
      message: `Edicion categoria id=${updated.id} code=${updated.code}`,
      dataJson: {
        before: {
          code: auditValue(before.code),
          name: auditValue(before.name),
          isActive: auditValue(before.isActive),
        },
        after: {
          code: auditValue(updated.code),
          name: auditValue(updated.name),
          isActive: auditValue(updated.isActive),
        },
      } as Prisma.InputJsonValue,
      fields: fields.length > 0 ? fields : undefined,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Error en PUT /api/categorias/[id]:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { error: "Ya existe una categoria con ese nombre/codigo (prueba con otro nombre)" },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Error al actualizar categoria" }, { status: 500 });
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const { id } = await params;
    const categoryId = Number(id);
    if (!Number.isFinite(categoryId)) {
      return NextResponse.json({ error: "ID invalido" }, { status: 400 });
    }

    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    await assertHasPermission(session.userId, "categoria_gestionar");

    const before = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!before) {
      return NextResponse.json({ error: "Categoria no encontrada" }, { status: 404 });
    }

    const productsCount = await prisma.product.count({ where: { categoryId } });
    if (productsCount > 0) {
      return NextResponse.json(
        { error: "No se puede eliminar: hay productos asociados a esta categoria" },
        { status: 409 },
      );
    }

    await prisma.category.delete({ where: { id: categoryId } });

    await createAuditEvent({
      actorUserId: session.userId,
      action: "categoria_eliminar",
      entityType: "category",
      entityId: categoryId,
      message: `Eliminacion categoria id=${categoryId} code=${before.code}`,
      dataJson: {
        deleted: { code: before.code, name: before.name, isActive: before.isActive },
      } as Prisma.InputJsonValue,
      fields: [
        { fieldPath: "category.code", oldValue: auditValue(before.code), newValue: null },
        { fieldPath: "category.name", oldValue: auditValue(before.name), newValue: null },
      ],
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Error en DELETE /api/categorias/[id]:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al eliminar categoria" }, { status: 500 });
  }
}

