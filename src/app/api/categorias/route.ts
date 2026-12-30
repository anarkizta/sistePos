import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { AuthError, assertHasAnyPermission, assertHasPermission, getSessionContextById } from "@/lib/auth";
import { auditValue, createAuditEvent } from "@/lib/audit";

type CreateBody = {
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

/** Listado de categorias (para filtros y selector en productos). */
export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    await assertHasAnyPermission(session.userId, ["inventario_consultar", "categoria_gestionar"]);

    const categories = await prisma.category.findMany({
      orderBy: [{ isActive: "desc" }, { name: "asc" }],
      select: { id: true, code: true, name: true, isActive: true, createdAt: true, updatedAt: true },
    });
    return NextResponse.json(categories);
  } catch (error) {
    console.error("Error en GET /api/categorias:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al listar categorias" }, { status: 500 });
  }
}

/** Crear categoria. */
export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    await assertHasPermission(session.userId, "categoria_gestionar");

    const body = (await request.json()) as CreateBody;
    const name = String(body?.name ?? "").trim();
    const isActive = body?.isActive !== false;

    if (!name) {
      return NextResponse.json({ error: "name es obligatorio" }, { status: 400 });
    }

    // code interno autogenerado desde el nombre (el usuario no lo ingresa)
    const codeBase = toCategoryCode(name);

    const created = await prisma.category.create({
      data: { code: codeBase, name, isActive },
      select: { id: true, code: true, name: true, isActive: true, createdAt: true, updatedAt: true },
    });

    await createAuditEvent({
      actorUserId: session.userId,
      action: "categoria_crear",
      entityType: "category",
      entityId: created.id,
      message: `Alta de categoria id=${created.id} code=${created.code}`,
      dataJson: {
        code: created.code,
        name: created.name,
        isActive: created.isActive,
      } as Prisma.InputJsonValue,
      fields: [
        { fieldPath: "category.code", oldValue: null, newValue: auditValue(created.code) },
        { fieldPath: "category.name", oldValue: null, newValue: auditValue(created.name) },
        { fieldPath: "category.isActive", oldValue: null, newValue: auditValue(created.isActive) },
      ],
    });

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error("Error en POST /api/categorias:", error);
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
    return NextResponse.json({ error: "Error al crear categoria" }, { status: 500 });
  }
}

