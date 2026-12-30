import { describe, expect, it } from "vitest";
import { dec, money, qtyDec, splitTax } from "../src/lib/sale-service";

describe("splitTax", () => {
  it("gravado: separa neto e IVA 19% del precio con impuesto", () => {
    const r = splitTax("1190", false);
    expect(r.net.toFixed(2)).toBe("1000.00");
    expect(r.tax.toFixed(2)).toBe("190.00");
    expect(r.exempt.toFixed(2)).toBe("0.00");
    expect(r.gross.toFixed(2)).toBe("1190.00");
  });

  it("gravado: redondea al centavo (neto + IVA = bruto)", () => {
    const r = splitTax("100", false);
    expect(r.net.toFixed(2)).toBe("84.03");
    expect(r.tax.toFixed(2)).toBe("15.97");
    expect(r.net.add(r.tax).toFixed(2)).toBe("100.00");
  });

  it("exento: todo el bruto queda exento", () => {
    const r = splitTax("1000", true);
    expect(r.net.toFixed(2)).toBe("0.00");
    expect(r.exempt.toFixed(2)).toBe("1000.00");
    expect(r.tax.toFixed(2)).toBe("0.00");
  });
});

describe("decimales de dinero y cantidad", () => {
  it("money redondea a 2 decimales HALF_UP", () => {
    expect(money("1.005").toFixed(2)).toBe("1.01");
    expect(money("1.004").toFixed(2)).toBe("1.00");
  });

  it("qtyDec redondea a 3 decimales", () => {
    expect(qtyDec("1.2345").toFixed(3)).toBe("1.235");
    expect(qtyDec("2").toFixed(3)).toBe("2.000");
  });

  it("dec conserva el valor exacto", () => {
    expect(dec("2.5").toFixed(2)).toBe("2.50");
  });
});
