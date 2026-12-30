import { describe, expect, it } from "vitest";
import { fiscalProfileComplete } from "../src/lib/fiscal";

const complete = {
  rut: "76.111.222-3",
  legalName: "Comercial Limitada",
  address: "Av. Siempre Viva 1",
  commune: "Temuco",
  city: "Temuco",
};

describe("fiscalProfileComplete", () => {
  it("true cuando están los 5 campos", () => {
    expect(fiscalProfileComplete(complete)).toBe(true);
  });

  it("false si falta un campo o queda en blanco", () => {
    expect(fiscalProfileComplete({ ...complete, city: "" })).toBe(false);
    expect(fiscalProfileComplete({ ...complete, rut: "   " })).toBe(false);
    expect(fiscalProfileComplete(complete)).toBe(true);
    const withoutCommune = { ...complete, commune: undefined };
    expect(fiscalProfileComplete(withoutCommune)).toBe(false);
  });

  it("false para null o undefined", () => {
    expect(fiscalProfileComplete(null)).toBe(false);
    expect(fiscalProfileComplete(undefined)).toBe(false);
  });
});
