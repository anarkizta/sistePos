import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { AuthError, assertHasPermission, getSessionContextById } from "@/lib/auth";
import { auditValue, createAuditEvent } from "@/lib/audit";
import { dec, money, type DecimalValue } from "@/lib/sale-service";

async function getSession() {
  const cookieStore = await cookies();
  const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
  return getSessionContextById(sessionId);
}

function parseOptionalMoney(value: unknown): Prisma.Decimal | null {
  if (value === undefined || value === null || String(value).trim() === "") return null;
  return money(value as DecimalValue);
}

export async function GET() {
  try {
    const session = await getSession();
    await assertHasPermission(session.userId, "cliente_consultar");

    const customers = await prisma.customer.findMany({
      orderBy: { id: "desc" },
      include: {
        fiscalProfile: true,
        creditEntries: { select: { amount: true }, orderBy: { id: "asc" } },
      },
    });

    const result = customers.map((customer) => {
      const { creditEntries, ...rest } = customer;
      const balance = creditEntries.reduce(
        (sum, entry) => sum.plus(dec(entry.amount)),
        dec(0),
      );
      return {
        ...rest,
        balance: money(balance).toFixed(2),
        // Compatibilidad: el campo legacy refleja el saldo del libro.
        credit: money(balance).toFixed(2),
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error en GET /api/clientes:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al obtener clientes" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    await assertHasPermission(session.userId, "cliente_gestionar");

    const data = await request.json();
    if (!data?.name || !String(data.name).trim()) {
      return NextResponse.json({ error: "El nombre es obligatorio" }, { status: 400 });
    }

    const fiscal = data?.fiscalProfile && typeof data.fiscalProfile === "object"
      ? (data.fiscalProfile as Record<string, unknown>)
      : null;

    const customer = await prisma.customer.create({
      data: {
        name: String(data.name).trim(),
        rut: data.rut ? String(data.rut).trim() : null,
        email: data.email ? String(data.email).trim() : null,
        phone: data.phone ? String(data.phone).trim() : null,
        creditLimit: parseOptionalMoney(data.creditLimit),
        // El saldo ya no se ingresa como campo libre: nace del libro en 0.
        credit: 0,
        ...(fiscal
          ? {
              fiscalProfile: {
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
              },
            }
          : {}),
      },
      include: { fiscalProfile: true },
    });

    await createAuditEvent({
      actorUserId: session.userId,
      action: "cliente_crear",
      entityType: "customer",
      entityId: customer.id,
      message: `Alta cliente id=${customer.id}`,
      dataJson: {
        name: customer.name,
        rut: customer.rut,
        email: customer.email,
        phone: customer.phone,
        creditLimit: customer.creditLimit ? String(customer.creditLimit) : null,
        hasFiscalProfile: Boolean(customer.fiscalProfile),
      } as Prisma.InputJsonValue,
      fields: [
        { fieldPath: "customer.name", oldValue: null, newValue: auditValue(customer.name) },
        { fieldPath: "customer.rut", oldValue: null, newValue: auditValue(customer.rut) },
        { fieldPath: "customer.email", oldValue: null, newValue: auditValue(customer.email) },
        { fieldPath: "customer.phone", oldValue: null, newValue: auditValue(customer.phone) },
        {
          fieldPath: "customer.creditLimit",
          oldValue: null,
          newValue: customer.creditLimit ? String(customer.creditLimit) : null,
        },
      ],
    });

    return NextResponse.json({ ...customer, balance: "0.00" }, { status: 201 });
  } catch (error) {
    console.error("Error en POST /api/clientes:", error);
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
    }
    const message = error instanceof Error ? error.message : "Error al crear cliente";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
