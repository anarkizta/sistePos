import prisma from "@/lib/prisma";
import { dec, money } from "@/lib/sale-service";

export type ArqueoTotals = {
  openingCash: number;
  salesCash: number;
  salesCard: number;
  salesTransfer: number;
  salesVale: number;
  salesCredit: number;
  cashMovementsNet: number;
  salesTotal: number;
  expectedCashInDrawer: number;
};

function num(d: unknown): number {
  if (d == null) return 0;
  const n = Number(d);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Totales de arqueo para un turno.
 * Fuente principal: SalePayment de ventas no anuladas. Las ventas legacy sin
 * pagos se suman por su paymentMethod/totalAmount historico. El esperado de
 * caja incluye ademas los CashMovement del turno (devoluciones en efectivo,
 * entradas/salidas registradas).
 */
export async function computeShiftArqueoTotals(shiftId: number): Promise<ArqueoTotals> {
  const shift = await prisma.shift.findUnique({
    where: { id: shiftId },
    select: { openingCashAmount: true },
  });
  if (!shift) {
    throw new Error("Turno no encontrado");
  }

  const openingCash = num(shift.openingCashAmount);

  const sales = await prisma.sale.findMany({
    where: { shiftId, status: { not: "CANCELLED" } },
    select: {
      totalAmount: true,
      paymentMethod: true,
      payments: { select: { method: true, amount: true } },
    },
  });

  let salesCash = dec(0);
  let salesCard = dec(0);
  let salesTransfer = dec(0);
  let salesVale = dec(0);
  let salesCredit = dec(0);

  const add = (method: string, amount: unknown) => {
    const v = dec(String(amount ?? 0));
    if (method === "EFECTIVO") salesCash = salesCash.add(v);
    else if (method === "TARJETA") salesCard = salesCard.add(v);
    else if (method === "TRANSFERENCIA") salesTransfer = salesTransfer.add(v);
    else if (method === "VALE") salesVale = salesVale.add(v);
    else if (method === "CREDITO") salesCredit = salesCredit.add(v);
  };

  for (const sale of sales) {
    if (sale.payments.length > 0) {
      for (const p of sale.payments) add(p.method, p.amount);
    } else {
      add(sale.paymentMethod, sale.totalAmount);
    }
  }

  const movementRows = await prisma.cashMovement.groupBy({
    by: ["type"],
    where: { shiftId },
    _sum: { amount: true },
  });
  let cashMovementsNet = dec(0);
  for (const row of movementRows) {
    const sum = dec(String(row._sum.amount ?? 0));
    cashMovementsNet = row.type === "SALIDA" ? cashMovementsNet.sub(sum.abs()) : cashMovementsNet.add(sum.abs());
  }

  const salesCashN = money(salesCash).toNumber();
  const salesCardN = money(salesCard).toNumber();
  const salesTransferN = money(salesTransfer).toNumber();
  const salesValeN = money(salesVale).toNumber();
  const salesCreditN = money(salesCredit).toNumber();
  const cashMovementsNetN = money(cashMovementsNet).toNumber();

  const salesTotal = salesCashN + salesCardN + salesTransferN + salesValeN;
  const expectedCashInDrawer = openingCash + salesCashN + cashMovementsNetN;

  return {
    openingCash,
    salesCash: salesCashN,
    salesCard: salesCardN,
    salesTransfer: salesTransferN,
    salesVale: salesValeN,
    salesCredit: salesCreditN,
    cashMovementsNet: cashMovementsNetN,
    salesTotal,
    expectedCashInDrawer,
  };
}
