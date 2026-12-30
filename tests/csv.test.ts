import { describe, expect, it } from "vitest";
import { csvToTable, normalizeHeader, parseCsv, pick, toNumber } from "../src/lib/csv";

describe("parseCsv", () => {
  it("parsea comillas con coma interna", () => {
    expect(parseCsv('a,"b,c",d\n1,2,3')).toEqual([
      ["a", "b,c", "d"],
      ["1", "2", "3"],
    ]);
  });

  it("parsea separador punto y coma", () => {
    expect(parseCsv("a;b;c\n1;2;3")).toEqual([
      ["a", "b", "c"],
      ["1", "2", "3"],
    ]);
  });
});

describe("normalizeHeader", () => {
  it("quita espacios, acentos y símbolos", () => {
    expect(normalizeHeader("Precio Venta")).toBe("precioventa");
    expect(normalizeHeader("Inv. Mínimo")).toBe("invminimo");
  });
});

describe("csvToTable + pick", () => {
  it("busca columnas por alias normalizado", () => {
    const table = csvToTable("Codigo,Descripcion,Precio Venta\n001,Arroz,1190");
    expect(table.rows).toHaveLength(1);
    expect(pick(table.rows[0], table, ["codigo", "code"])).toBe("001");
    expect(pick(table.rows[0], table, ["precioventa", "precio venta"])).toBe("1190");
  });
});

describe("toNumber", () => {
  it("acepta coma decimal y signo pesos", () => {
    expect(toNumber("123,45")).toBe(123.45);
    expect(toNumber("$ 1000")).toBe(1000);
    expect(toNumber("12.5")).toBe(12.5);
  });

  it("devuelve null para vacío o no numérico", () => {
    expect(toNumber("")).toBeNull();
    expect(toNumber("abc")).toBeNull();
  });
});
