import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { AuthError, assertHasPermission, getSessionContextById } from "@/lib/auth";
import { createAuditEvent, diffFields } from "@/lib/audit";
import { dec, money, type DecimalValue } from "@/lib/sale-service";

type Params = { params: Promise<{ id: string }> };

async function getSession() {
  const cookieStore = await cookies();
  const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
  return getSessionContextById(sessionId);
}

function parseOptionalMoney(value: unknown): Prisma.Decimal | null {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  return money(value as DecimalValue);
}

function parseCustomerId(id: string) {
  const customerId = Number(id);
  return Number.isFinite(customerId) ? customerId : null;
}

// GET /api/clientes/[id] — ficha + perfil fiscal + libro de crédito.
export async function GET(_req: Request, { params }: Params) {
  const { id } = await params;
  const customerId = parseCustomerId(id);
  if (customerId === null) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  try {
    const session = await getSession();
    await assertHasPermission(session.userId, "cliente_consultar");

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        fiscalProfile: true,
        creditEntries: {
          orderBy: { id: "desc" },
          include: {
            sale: { select: { id: true, folio: true, totalAmount: true, status: true } },
            appliedSale: {
              select: { id: true, folio: true, totalAmount: true, status: true },
            },
          },
        },
      },
    });
    if (!customer) {
      return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
    }

    const balance = customer.creditEntries.reduce(
      (sum, entry) => sum.plus(dec(entry.amount)),
      dec(0),
    );

    return NextResponse.json({
      ...customer,
      balance: money(balance).toFixed(2),
      credit: money(balance).toFixed(2),
    });
  } catch (error) {
    console.error(`Error en GET /api/clientes/${id}:`, error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al obtener cliente" }, { status: 500 });
  }
}

// PUT /api/clientes/[id] — datos y límite; el saldo NO se edita como campo libre.
export async function PUT(req: Request, { params }: Params) {
  const { id } = await params;
  const customerId = parseCustomerId(id);
  if (customerId === null) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  try {
    const session = await getSession();
    await assertHasPermission(session.userId, "cliente_gestionar");

    const data = await req.json();
    if (!data?.name || !String(data.name).trim()) {
      return NextResponse.json({ error: "El nombre es obligatorio" }, { status: 400 });
    }

    const before = await prisma.customer.findUnique({
      where: { id: customerId },
      include: { fiscalProfile: true },
    });
    if (!before) {
      return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
    }

    const fiscal =
      data?.fiscalProfile && typeof data.fiscalProfile === "object"
        ? (data.fiscalProfile as Record<string, unknown>)
        : null;

    const customer = await prisma.customer.update({
      where: { id: customerId },
      data: {
        name: String(data.name).trim(),
        rut: data.rut ? String(data.rut).trim() : null,
        email: data.email ? String(data.email).trim() : null,
        phone: data.phone ? String(data.phone).trim() : null,
        creditLimit: parseOptionalMoney(data.creditLimit),
        ...(fiscal
          ? {
              fiscalProfile: {
                upsert: {
                  create: {
                    rut: fiscal.rut ? String(fiscal.rut).trim() : null,
                    legalName: fiscal.legalName ? String(fiscal.legalName).trim() : null,
                    businessSector: fiscal.businessSector
                      ? String(fiscal.businessSector).trim()
                      : null,
                    address: fiscal.address ? String(fiscal.address).trim() : null,
                    commune: fiscal.commune ? String(fiscal.commune).trim() : null,
                    city: fiscal.city ? String(fiscal.city).trim() : null,
                    email: fiscal.email ? String(fiscal.email).trim() : null,
                  },
                  update: {
                    rut: fiscal.rut ? String(fiscal.rut).trim() : null,
                    legalName: fiscal.legalName ? String(fiscal.legalName).trim() : null,
                    businessSector: fiscal.businessSector
                      ? String(fiscal.businessSector).trim()
                      : null,
                    address: fiscal.address ? String(fiscal.address).trim() : null,
                    commune: fiscal.commune ? String(fiscal.commune).trim() : null,
                    city: fiscal.city ? String(fiscal.city).trim() : null,
                    email: fiscal.email ? String(fiscal.email).trim() : null,
                  },
                },
              },
            }
          : {}),
      },
      include: { fiscalProfile: true },
    });

    const beforeRec: Record<string, unknown> = {
      name: before.name,
      rut: before.rut,
      email: before.email,
      phone: before.phone,
      creditLimit: before.creditLimit ? String(before.creditLimit) : null,
    };
    const afterRec: Record<string, unknown> = {
      name: customer.name,
      rut: customer.rut,
      email: customer.email,
      phone: customer.phone,
      creditLimit: customer.creditLimit ? String(customer.creditLimit) : null,
    };
    const fields = diffFields(
      "customer",
      ["name", "rut", "email", "phone", "creditLimit"],
      beforeRec,
      afterRec,
    );

    await createAuditEvent({
      actorUserId: session.userId,
      action: "cliente_editar",
      entityType: "customer",
      entityId: customer.id,
      message: `Edicion cliente id=${customer.id}`,
      dataJson: { before: beforeRec, after: afterRec } as Prisma.InputJsonValue,
      fields: fields.length > 0 ? fields : undefined,
    });

    return NextResponse.json(customer);
  } catch (error) {
    console.error(`Error en PUT /api/clientes/${id}:`, error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") {
        return NextResponse.json(
          { error: "Ya existe un cliente con ese RUT" },
          { status: 409 },
        );
      }
      if (error.code === "P2025") {
        return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
      }
    }
    return NextResponse.json({ error: "Error al actualizar cliente" }, { status: 500 });
  }
}

// DELETE /api/clientes/[id] — bloqueado si el cliente tiene libro o ventas.
export async function DELETE(_req: Request, { params }: Params) {
  const { id } = await params;
  const customerId = parseCustomerId(id);
  if (customerId === null) {
    return NextResponse.json({ error: "ID inválido" }, { status: 400 });
  }

  try {
    const session = await getSession();
    await assertHasPermission(session.userId, "cliente_gestionar");

    const before = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!before) {
      return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
    }

    const [entryCount, saleCount] = await Promise.all([
      prisma.creditLedgerEntry.count({ where: { customerId } }),
      prisma.sale.count({ where: { customerId } }),
    ]);
    if (entryCount > 0 || saleCount > 0) {
      return NextResponse.json(
        {
          error:
            "No se puede eliminar un cliente con movimientos de crédito o ventas asociadas",
          creditEntries: entryCount,
          sales: saleCount,
        },
        { status: 409 },
      );
    }

    await prisma.customer.delete({ where: { id: customerId } });

    await createAuditEvent({
      actorUserId: session.userId,
      action: "cliente_eliminar",
      entityType: "customer",
      entityId: customerId,
      message: `Eliminacion cliente id=${customerId} nombre=${before.name}`,
      dataJson: {
        deleted: {
          name: before.name,
          rut: before.rut,
          email: before.email,
          phone: before.phone,
        },
      } as Prisma.InputJsonValue,
      fields: [
        { fieldPath: "customer.name", oldValue: String(before.name), newValue: null },
        {
          fieldPath: "customer.rut",
          oldValue: before.rut ? String(before.rut) : null,
          newValue: null,
        },
      ],
    });

    return NextResponse.json({ message: "Cliente eliminado correctamente" });
  } catch (error) {
    console.error(`Error en DELETE /api/clientes/${id}:`, error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") {
        return NextResponse.json({ error: "Cliente no encontrado" }, { status: 404 });
      }
    }
    return NextResponse.json({ error: "Error al eliminar cliente" }, { status: 500 });
  }
}
