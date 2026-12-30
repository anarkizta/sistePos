import { describe, expect, it } from "vitest";
import { formatCLP, formatTicketText } from "../src/lib/ticket-format";

const sale = {
  id: 7,
  folio: 12,
  status: "COMPLETED",
  createdAt: "2026-12-12T10:00:00.000Z",
  totalAmount: "1190",
  subtotalNet: "1000",
  exemptAmount: "0",
  taxAmount: "190",
  discountAmount: "0",
  balanceAmount: "0",
  items: [
    {
      productName: "Arroz",
      productCode: "123",
      quantity: "2",
      unitPrice: "595",
      discountAmount: "0",
      priceRule: "NORMAL",
      returnedQuantity: "0",
    },
  ],
  payments: [{ method: "EFECTIVO", amount: "1190" }],
};

describe("formatCLP", () => {
  it("formatea miles con separador es-CL", () => {
    expect(formatCLP(1234567)).toBe("$1.234.567");
    expect(formatCLP(0)).toBe("$0");
  });
});

describe("formatTicketText", () => {
  it("ancho 48: ninguna línea supera el ancho y trae totales/producto", () => {
    const text = formatTicketText(sale, 48);
    const lines = text.split("\n");
    expect(lines.length).toBeGreaterThan(5);
    for (const line of lines) {
      expect(line.length).toBeLessThanOrEqual(48);
    }
    expect(text).toContain("ARROZ");
    expect(text).toContain("190");
  });

  it("ancho 40: ninguna línea supera 40 columnas", () => {
    const text = formatTicketText(sale, 40);
    for (const line of text.split("\n")) {
      expect(line.length).toBeLessThanOrEqual(40);
    }
  });
});
