"use client";

import { useCallback, useEffect, useState } from "react";
import { BarChart3, RefreshCw } from "lucide-react";

type StoreRow = { id: number; code: string; name: string };

const REPORT_TYPES = [
  { value: "corte-dia", label: "Corte de día" },
  { value: "ventas", label: "Ventas" },
  { value: "ganancia", label: "Ganancia por producto" },
  { value: "iva-mensual", label: "IVA mensual" },
] as const;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asRows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.map((row) => asRecord(row));
}

function textOf(value: unknown): string {
  if (value === null || value === undefined) return "-";
  if (typeof value === "string" || typeof value === "number") return String(value);
  return JSON.stringify(value);
}

export default function ReportesPage() {
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [storeId, setStoreId] = useState<number | null>(null);
  const [reportType, setReportType] = useState<string>("corte-dia");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Record<string, unknown> | null>(null);

  const loadStores = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch("/api/tiendas");
      const data = (await r.json().catch(() => ({}))) as { error?: string } | StoreRow[];
      if (!r.ok) throw new Error(typeof data === "object" && data !== null && "error" in data ? String(data.error) : "Error al cargar sucursales");
      const list = data as StoreRow[];
      setStores(list);
      if (list.length === 1) setStoreId(list[0].id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al cargar sucursales");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStores();
  }, [loadStores]);

  const runReport = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const qs = new URLSearchParams({ type: reportType });
      if (storeId !== null) qs.set("storeId", String(storeId));
      if (from) qs.set("from", from);
      if (to) qs.set("to", to);
      const res = await fetch(`/api/reportes?${qs.toString()}`);
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "No se pudo generar el reporte");
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo generar el reporte");
      setResult(null);
    } finally {
      setBusy(false);
    }
  }, [reportType, storeId, from, to]);

  useEffect(() => {
    if (storeId !== null) void runReport();
  }, [storeId, runReport]);

  const summary = asRecord(result?.summary);
  const rows = asRows(result?.rows);
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];

  return (
    <div className="flex flex-col h-full space-y-6">
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <h1 className="text-2xl font-bold flex items-center gap-3 text-slate-800">
          <BarChart3 className="w-7 h-7 text-blue-600" />
          Reportes
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          Corte de día, ventas, ganancia con costo histórico e IVA mensual. El envío fiscal al SII queda diferido (Bloque 7 sin conexión externa).
        </p>
      </div>

      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-wrap items-end gap-3">
        <label className="text-sm text-slate-600 flex flex-col gap-1">
          Sucursal
          <select
            value={storeId ?? ""}
            onChange={(e) => setStoreId(e.target.value === "" ? null : Number(e.target.value))}
            className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
            disabled={loading}
          >
            <option value="">Todas / sesión</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-slate-600 flex flex-col gap-1">
          Tipo
          <select value={reportType} onChange={(e) => setReportType(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 bg-white">
            {REPORT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-slate-600 flex flex-col gap-1">
          Desde
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2" />
        </label>
        <label className="text-sm text-slate-600 flex flex-col gap-1">
          Hasta
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2" />
        </label>
        <button
          type="button"
          onClick={() => void runReport()}
          disabled={busy}
          className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg font-medium"
        >
          <RefreshCw className="w-4 h-4" />
          {busy ? "Generando…" : "Generar reporte"}
        </button>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">{error}</div>}

      {Object.keys(summary).length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Object.entries(summary).map(([key, value]) => (
            <div key={key} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
              <div className="text-xs uppercase tracking-wide text-slate-400">{key}</div>
              <div className="text-lg font-bold text-slate-800 mt-1">{textOf(value)}</div>
            </div>
          ))}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 font-semibold text-slate-800">Detalle</div>
        {rows.length === 0 ? (
          <p className="p-4 text-slate-500 text-sm">{loading || busy ? "Cargando…" : "Sin resultados para el rango seleccionado."}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500 border-b border-slate-200">
                  {columns.map((col) => (
                    <th key={col} className="p-3 text-left font-medium">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    {columns.map((col) => (
                      <td key={col} className="p-3 text-slate-700">
                        {textOf(row[col])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
