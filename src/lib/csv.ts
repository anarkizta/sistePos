// Parser CSV simple y robusto para importacion de productos.
// Soporta comillas dobles con comas internas y saltos delimitados por , o ;

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === "," || ch === ";") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && clean[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export function normalizeHeader(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");
}

export type CsvTable = {
  headers: string[];
  indexByKey: Map<string, number>;
  rows: Record<string, string>[];
};

export function csvToTable(text: string): CsvTable {
  const raw = parseCsv(text);
  if (raw.length === 0) return { headers: [], indexByKey: new Map(), rows: [] };
  const headers = raw[0].map((h) => h.trim());
  const indexByKey = new Map<string, number>();
  headers.forEach((h, idx) => indexByKey.set(normalizeHeader(h), idx));
  const rows = raw.slice(1).map((cells) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = (cells[idx] ?? "").trim();
    });
    return obj;
  });
  return { headers, indexByKey, rows };
}

export function pick(row: Record<string, string>, table: CsvTable, aliases: string[]): string {
  for (const alias of aliases) {
    const idx = table.indexByKey.get(normalizeHeader(alias));
    if (idx !== undefined) {
      const header = table.headers[idx];
      return row[header] ?? "";
    }
  }
  return "";
}

export function toNumber(value: string): number | null {
  const cleaned = value.trim().replace(/\$/g, "").replace(/\s/g, "");
  if (cleaned === "") return null;
  const normalized = cleaned.includes(",") && !cleaned.includes(".")
    ? cleaned.replace(",", ".")
    : cleaned.replace(/,/g, "");
  const num = Number(normalized);
  return Number.isFinite(num) ? num : null;
}
