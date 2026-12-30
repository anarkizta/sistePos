import { describe, expect, it } from "vitest";
import {
  createEmptyOpeningQuantities,
  parseOpeningCashPayload,
  sumOpeningDenominations,
} from "../src/lib/opening-denominations";

describe("sumOpeningDenominations", () => {
  it("suma valor x cantidad de billetes y monedas", () => {
    const q = createEmptyOpeningQuantities();
    q[20000] = 2;
    q[500] = 3;
    expect(sumOpeningDenominations(q)).toBe(41500);
  });

  it("cantidades vacías suman cero", () => {
    expect(sumOpeningDenominations(createEmptyOpeningQuantities())).toBe(0);
  });
});

describe("parseOpeningCashPayload", () => {
  it("modo denominaciones válido", () => {
    const r = parseOpeningCashPayload({ openingDenominations: { 1000: 2 } });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.mode).toBe("denominations");
      expect(r.openingCashAmount).toBe(2000);
    }
  });

  it("modo legacy por monto", () => {
    const r = parseOpeningCashPayload({ openingCashAmount: 5000 });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.mode).toBe("legacy");
      expect(r.openingCashAmount).toBe(5000);
      expect(r.openingDenominationsJson).toBeNull();
    }
  });

  it("rechaza monto negativo o denominación desconocida", () => {
    expect(parseOpeningCashPayload({ openingCashAmount: -1 }).ok).toBe(false);
    expect(parseOpeningCashPayload({ openingDenominations: { 999: 1 } }).ok).toBe(false);
  });
});
