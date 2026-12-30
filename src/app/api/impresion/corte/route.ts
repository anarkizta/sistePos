import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import { AuthError, getSessionContextById } from "@/lib/auth";
import { HttpError } from "@/lib/sale-service";
import { computeShiftArqueoTotals } from "@/lib/shift-arqueo";
import { printText } from "@/lib/print-agent";
import { formatCorteText } from "@/lib/ticket-format";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    await getSessionContextById(sessionId);
    const body = (await request.json().catch(() => ({}))) as { shiftId?: number };
    const shiftId = Number(body.shiftId);
    if (!Number.isInteger(shiftId) || shiftId <= 0) {
      throw new HttpError("Indica el turno a imprimir", 400);
    }
    const shift = await prisma.shift.findUnique({
      where: { id: shiftId },
      include: {
        store: { select: { name: true, code: true } },
        terminal: { select: { name: true, code: true } },
        user: { select: { displayName: true, username: true } },
      },
    });
    if (!shift) throw new HttpError("Turno no encontrado", 404);
    const totals = await computeShiftArqueoTotals(shiftId);
    const text = formatCorteText(
      {
        id: shift.id,
        status: shift.status,
        openedAt: shift.openedAt.toISOString(),
        closedAt: shift.closedAt ? shift.closedAt.toISOString() : null,
        store: shift.store,
        terminal: shift.terminal,
        cashier: shift.user,
        countedCash: shift.countedCash == null ? null : String(shift.countedCash),
        differenceCash: shift.differenceCash == null ? null : String(shift.differenceCash),
        closingCashAmount: shift.closingCashAmount == null ? null : String(shift.closingCashAmount),
      },
      {
        openingCash: String(totals.openingCash),
        salesCash: String(totals.salesCash),
        salesCard: String(totals.salesCard),
        salesTransfer: String(totals.salesTransfer),
        salesVale: String(totals.salesVale),
        salesCredit: String(totals.salesCredit),
        cashMovementsNet: String(totals.cashMovementsNet),
        expectedCashInDrawer: String(totals.expectedCashInDrawer),
      },
      48,
    );
    const result = await printText(text, { drawer: false, copies: 1 });
    return NextResponse.json(
      { shiftId: shift.id, ok: result.ok, simulated: result.simulated, agentOnline: result.agentOnline, message: result.message },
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
    return NextResponse.json({ error: "Error al enviar el corte a imprimir" }, { status: 500 });
  }
}
