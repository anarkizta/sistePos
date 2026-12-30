// Formato de ticket en texto plano para impresora térmica ESC/POS.
//
// El ancho típico es 48 columnas en papel de 80 mm y 40 en 58 mm.
// Los montos se muestran sin decimales (CLP), igual que en la pantalla.

export interface TicketSaleItemLike {
  productName: string;
  productCode?: string | null;
  quantity: string | number;
  unitPrice: string | number;
  discountAmount?: string | number;
  priceRule?: string;
  returnedQuantity?: string | number;
}

export interface TicketPaymentLike {
  method: string;
  amount: string | number;
}

export interface TicketSaleLike {
  id: number;
  folio?: number | null;
  status?: string;
  createdAt: string;
  completedAt?: string | null;
  totalAmount: string | number;
  paymentMethod?: string;
  subtotalNet?: string | number | null;
  exemptAmount?: string | number | null;
  taxAmount?: string | number | null;
  discountAmount?: string | number | null;
  balanceAmount?: string | number | null;
  user?: { displayName?: string; username?: string } | null;
  customer?: { name?: string; rut?: string | null } | null;
  items?: TicketSaleItemLike[];
  payments?: TicketPaymentLike[];
  shift?: {
    store?: { name?: string; code?: string } | null;
    terminal?: { name?: string; code?: string } | null;
    cashier?: { displayName?: string; username?: string } | null;
  } | null;
}

function num(value: string | number | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export function formatCLP(value: string | number | null | undefined): string {
  return `$${Math.round(num(value)).toLocaleString("es-CL")}`;
}

function padEnd(value: string, width: number): string {
  return value.length >= width ? value.slice(0, width) : value + " ".repeat(width - value.length);
}

function padStart(value: string, width: number): string {
  return value.length >= width ? value.slice(0, width) : " ".repeat(width - value.length) + value;
}

function center(value: string, width: number): string {
  const text = value.length > width ? value.slice(0, width) : value;
  const left = Math.floor((width - text.length) / 2);
  return " ".repeat(left) + text;
}

function line(label: string, amount: string, width: number): string {
  const right = padStart(amount, Math.min(14, Math.floor(width / 3)));
  const leftWidth = width - right.length - 1;
  return `${padEnd(label, leftWidth)} ${right}`;
}

function separator(width: number): string {
  return "-".repeat(width);
}

export function formatTicketText(sale: TicketSaleLike, width = 48): string {
  const w = width <= 40 ? 40 : 48;
  const lines: string[] = [];
  const storeName = sale.shift?.store?.name || sale.shift?.store?.code || "TIENDA";
  const terminal = sale.shift?.terminal
    ? [sale.shift.terminal.code, sale.shift.terminal.name].filter(Boolean).join(" ")
    : "";
  const folio = sale.folio != null ? `#${sale.folio}` : `#${sale.id}`;
  const cashier =
    sale.shift?.cashier?.displayName || sale.shift?.cashier?.username || sale.user?.displayName || sale.user?.username || "-";
  const date = new Date(sale.createdAt);

  lines.push(center(storeName.toUpperCase(), w));
  if (terminal) lines.push(center(terminal, w));
  lines.push(center("BOLETA", w));
  lines.push(center(`Folio ${folio}`, w));
  lines.push(separator(w));
  lines.push(padEnd(`Fecha: ${date.toLocaleString("es-CL")}`, w));
  lines.push(padEnd(`Cajero: ${cashier}`, w));
  if (sale.customer?.name) {
    lines.push(padEnd(`Cliente: ${sale.customer.name}${sale.customer.rut ? ` (${sale.customer.rut})` : ""}`, w));
  }
  if (sale.status && sale.status !== "COMPLETED" && sale.status !== "CREDIT") {
    lines.push(padEnd(`Estado: ${sale.status}`, w));
  }
  lines.push(separator(w));

  for (const item of sale.items ?? []) {
    const qty = num(item.quantity);
    const returned = num(item.returnedQuantity ?? 0);
    const unit = num(item.unitPrice);
    const subtotal = qty * unit - num(item.discountAmount ?? 0);
    lines.push(padEnd(item.productName.toUpperCase(), w));
    const detail = `${qty} x ${formatCLP(unit)}`;
    lines.push(line(`  ${detail}${item.priceRule && item.priceRule !== "NORMAL" ? ` (${item.priceRule})` : ""}`, formatCLP(subtotal), w));
    if (item.productCode) lines.push(padEnd(`  Cod: ${item.productCode}`, w));
    if (returned > 0) lines.push(padEnd(`  Devuelto: ${returned}`, w));
  }

  lines.push(separator(w));
  if (sale.subtotalNet != null) lines.push(line("Neto", formatCLP(sale.subtotalNet), w));
  if (num(sale.exemptAmount) > 0) lines.push(line("Exento", formatCLP(sale.exemptAmount), w));
  if (sale.taxAmount != null) lines.push(line("IVA 19%", formatCLP(sale.taxAmount), w));
  if (num(sale.discountAmount) > 0) lines.push(line("Descuento", `-${formatCLP(sale.discountAmount)}`, w));
  lines.push(line("TOTAL", formatCLP(sale.totalAmount), w));

  const payments = sale.payments ?? [];
  if (payments.length > 0) {
    lines.push(separator(w));
    for (const p of payments) {
      lines.push(line(p.method, formatCLP(p.amount), w));
    }
  } else if (sale.paymentMethod) {
    lines.push(line(sale.paymentMethod, formatCLP(sale.totalAmount), w));
  }

  if (num(sale.balanceAmount) > 0) {
    lines.push(line("Saldo a crédito", formatCLP(sale.balanceAmount), w));
  }

  lines.push(separator(w));
  lines.push(center("Gracias por su compra", w));
  lines.push("");
  return lines.join("\n");
}


export interface AbonoEntryLike {
  id: number;
  type: string;
  amount: string | number;
  balanceAfter: string | number;
  createdAt: string;
  notes?: string | null;
  sale?: { folio?: number | null } | null;
}

export interface AbonoCustomerLike {
  name?: string | null;
  rut?: string | null;
}

export function formatAbonoReceiptText(
  entry: AbonoEntryLike,
  customer: AbonoCustomerLike | null,
  width = 48,
): string {
  const w = width <= 40 ? 40 : 48;
  const lines: string[] = [];
  lines.push(center("RECIBO DE ABONO", w));
  lines.push(separator(w));
  if (customer?.name) {
    const rutTxt = customer.rut ? " (" + customer.rut + ")" : "";
    lines.push(padEnd("Cliente: " + customer.name + rutTxt, w));
  }
  lines.push(padEnd("Fecha: " + new Date(entry.createdAt).toLocaleString("es-CL"), w));
  if (entry.sale?.folio != null) lines.push(padEnd("Venta folio #" + entry.sale.folio, w));
  lines.push(separator(w));
  lines.push(line("Abono", formatCLP(Math.abs(num(entry.amount))), w));
  lines.push(line("Saldo despues", formatCLP(num(entry.balanceAfter)), w));
  if (entry.notes) lines.push(padEnd("Nota: " + entry.notes, w));
  lines.push(separator(w));
  lines.push(center("Gracias por su compra", w));
  lines.push("");
  return lines.join("\n");
}

export interface CorteShiftLike {
  id: number;
  status?: string;
  openedAt: string;
  closedAt?: string | null;
  store?: { name?: string | null; code?: string | null } | null;
  terminal?: { name?: string | null; code?: string | null } | null;
  cashier?: { displayName?: string | null; username?: string | null } | null;
  countedCash?: string | number | null;
  differenceCash?: string | number | null;
  closingCashAmount?: string | number | null;
}

export interface CorteTotalsLike {
  openingCash?: string | number | null;
  salesCash?: string | number | null;
  salesCard?: string | number | null;
  salesTransfer?: string | number | null;
  salesVale?: string | number | null;
  salesCredit?: string | number | null;
  cashMovementsNet?: string | number | null;
  expectedCashInDrawer?: string | number | null;
}

export function formatCorteText(
  shift: CorteShiftLike,
  totals: CorteTotalsLike,
  width = 48,
): string {
  const w = width <= 40 ? 40 : 48;
  const lines: string[] = [];
  const storeName = shift.store?.name || shift.store?.code || "TIENDA";
  lines.push(center(storeName.toUpperCase(), w));
  if (shift.terminal) {
    lines.push(center((shift.terminal.code ?? "") + " " + (shift.terminal.name ?? ""), w));
  }
  lines.push(center("CORTE DE TURNO", w));
  lines.push(center("Turno #" + shift.id, w));
  lines.push(separator(w));
  lines.push(padEnd("Apertura: " + new Date(shift.openedAt).toLocaleString("es-CL"), w));
  if (shift.closedAt) {
    lines.push(padEnd("Cierre: " + new Date(shift.closedAt).toLocaleString("es-CL"), w));
  }
  const cashierName = shift.cashier?.displayName || shift.cashier?.username || "-";
  lines.push(padEnd("Cajero: " + cashierName, w));
  if (shift.status) lines.push(padEnd("Estado: " + shift.status, w));
  lines.push(separator(w));
  lines.push(line("Fondo de apertura", formatCLP(num(totals.openingCash)), w));
  lines.push(line("Ventas efectivo", formatCLP(num(totals.salesCash)), w));
  lines.push(line("Ventas tarjeta", formatCLP(num(totals.salesCard)), w));
  lines.push(line("Transferencia", formatCLP(num(totals.salesTransfer)), w));
  lines.push(line("Vales", formatCLP(num(totals.salesVale)), w));
  lines.push(line("A credito", formatCLP(num(totals.salesCredit)), w));
  const movNet = num(totals.cashMovementsNet);
  lines.push(line("Movimientos netos", (movNet < 0 ? "-" : "+") + formatCLP(Math.abs(movNet)), w));
  lines.push(separator(w));
  lines.push(line("Efectivo esperado", formatCLP(num(totals.expectedCashInDrawer)), w));
  const counted = shift.countedCash ?? shift.closingCashAmount;
  if (counted != null) lines.push(line("Efectivo contado", formatCLP(num(counted)), w));
  if (shift.differenceCash != null) {
    const diff = num(shift.differenceCash);
    lines.push(line("Diferencia", (diff < 0 ? "-" : "+") + formatCLP(Math.abs(diff)), w));
  }
  lines.push(separator(w));
  lines.push(center("Fin de corte", w));
  lines.push("");
  return lines.join("\n");
}
