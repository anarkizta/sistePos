import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { AuthError, getSessionContextById } from "@/lib/auth";
import { HttpError } from "@/lib/sale-service";
import { printText } from "@/lib/print-agent";
import { formatTicketText } from "@/lib/ticket-format";

export async function POST(req: Request) {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    await getSessionContextById(sessionId);

    const body = (await req.json().catch(() => ({}))) as { saleId?: number };
    const saleId = Number(body.saleId);
    if (!Number.isInteger(saleId) || saleId <= 0) {
      throw new HttpError("Indica el id de la venta a imprimir", 400);
    }

    const sale = await prisma.sale.findUnique({
      where: { id: saleId },
      include: {
        customer: { select: { id: true, name: true, rut: true } },
        items: { orderBy: { id: "asc" } },
        payments: { orderBy: { id: "asc" } },
        shift: {
          include: {
            store: { select: { name: true, code: true } },
            terminal: { select: { name: true, code: true } },
            user: { select: { displayName: true, username: true } },
          },
        },
      },
    });
    if (!sale) throw new HttpError("Venta no encontrada", 404);

    const text = formatTicketText(
      {
        id: sale.id,
        folio: sale.folio,
        status: sale.status,
        createdAt: sale.createdAt.toISOString(),
        completedAt: sale.completedAt?.toISOString() ?? null,
        totalAmount: String(sale.totalAmount),
        subtotalNet: sale.subtotalNet == null ? null : String(sale.subtotalNet),
        exemptAmount: String(sale.exemptAmount),
        taxAmount: String(sale.taxAmount),
        discountAmount: String(sale.discountAmount),
        balanceAmount: String(sale.balanceAmount),
        paymentMethod: sale.paymentMethod,
        customer: sale.customer,
        user: sale.userId ? { displayName: sale.shift.user.displayName } : null,
        shift: {
          store: sale.shift.store,
          terminal: sale.shift.terminal,
          cashier: sale.shift.user,
        },
        items: sale.items.map((item) => ({
          productName: item.productName,
          productCode: item.productCode,
          quantity: String(item.quantity),
          unitPrice: String(item.unitPrice),
          discountAmount: String(item.discountAmount),
          priceRule: item.priceRule,
          returnedQuantity: String(item.returnedQuantity),
        })),
        payments: sale.payments.map((payment) => ({
          method: payment.method,
          amount: String(payment.amount),
          comment: payment.comment,
        })),
      },
      48,
    );

    const result = await printText(text, { drawer: true, copies: 1 });
    return NextResponse.json(
      {
        saleId: sale.id,
        folio: sale.folio,
        ok: result.ok,
        simulated: result.simulated,
        agentOnline: result.agentOnline,
        message: result.message,
      },
      { status: result.ok ? 200 : 502 },
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission },
        { status: error.status },
      );
    }
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Error al enviar el ticket a imprimir" }, { status: 500 });
  }
}
