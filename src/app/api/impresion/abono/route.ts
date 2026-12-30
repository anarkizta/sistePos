import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { AuthError, getSessionContextById } from "@/lib/auth";
import { HttpError } from "@/lib/sale-service";
import { printText } from "@/lib/print-agent";
import { formatAbonoReceiptText } from "@/lib/ticket-format";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    await getSessionContextById(sessionId);
    const body = (await request.json().catch(() => ({}))) as { entryId?: number };
    const entryId = Number(body.entryId);
    if (!Number.isInteger(entryId) || entryId <= 0) {
      throw new HttpError("Indica el abono a imprimir", 400);
    }
    const entry = await prisma.creditLedgerEntry.findUnique({
      where: { id: entryId },
      include: {
        customer: { select: { name: true, rut: true } },
        sale: { select: { folio: true } },
      },
    });
    if (!entry) throw new HttpError("Abono no encontrado", 404);
    const text = formatAbonoReceiptText(
      {
        id: entry.id,
        type: entry.type,
        amount: String(entry.amount),
        balanceAfter: String(entry.balanceAfter),
        createdAt: entry.createdAt.toISOString(),
        notes: entry.notes,
        sale: entry.sale ? { folio: entry.sale.folio } : null,
      },
      entry.customer,
      48,
    );
    const result = await printText(text, { drawer: false, copies: 1 });
    return NextResponse.json(
      { entryId: entry.id, ok: result.ok, simulated: result.simulated, agentOnline: result.agentOnline, message: result.message },
      { status: result.ok ? 200 : 502 },
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message, requiredPermission: error.requiredPermission }, { status: error.status });
    }
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return NextResponse.json({ error: "Error al enviar el recibo a imprimir" }, { status: 500 });
  }
}
