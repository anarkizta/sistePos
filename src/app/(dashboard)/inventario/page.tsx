"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRightLeft,
  Boxes,
  CheckCircle2,
  RefreshCw,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

type StoreRow = {
  id: number;
  code: string;
  name: string;
  terminals?: { id: number; code: string; name: string }[];
};

type ProductOption = {
  id: number;
  name: string;
  barcode: string | null;
};

type Row = Record<string, unknown>;

function asRows(data: unknown): Row[] {
  if (Array.isArray(data)) return data as Row[];
  if (data && typeof data === "object") {
    const obj = data as Record<string, unknown>;
    for (const key of ["items", "rows", "data", "movimientos", "bajos", "pendientes"]) {
      const v = obj[key];
      if (Array.isArray(v)) return v as Row[];
    }
  }
  return [];
}

function textOf(row: Row, keys: string[], fallback = "—"): string {
  for (const k of keys) {
    const v = row[k];
    if (typeof v === "string" && v !== "") return v;
    if (typeof v === "number") return String(v);
  }
  return fallback;
}

function productNameOf(row: Row): string {
  const p = row.product as Row | undefined;
  if (p && typeof p === "object") {
    const n = p.name;
    if (typeof n === "string" && n !== "") return n;
  }
  return textOf(row, ["productName", "name"]);
}

export default function InventarioPage() {
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [storeId, setStoreId] = useState<number | null>(null);
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [bajos, setBajos] = useState<Row[]>([]);
  const [movements, setMovements] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [movType, setMovType] = useState<"COMPRA" | "AJUSTE" | "MERMA" | "TRASPASO">("COMPRA");
  const [movProductId, setMovProductId] = useState("");
  const [movQuantity, setMovQuantity] = useState("");
  const [movUnitCost, setMovUnitCost] = useState("");
  const [movDestStoreId, setMovDestStoreId] = useState("");
  const [movNotes, setMovNotes] = useState("");

  const [conversionPreview, setConversionPreview] = useState<Row | null>(null);
  const [converting, setConverting] = useState(false);

  const loadStores = useCallback(async () => {
    try {
      const r = await fetch("/api/tiendas");
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(data.error ?? "Error al cargar sucursales");
      const list = data as StoreRow[];
      setStores(list);
      if (list.length === 1) setStoreId(list[0].id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al cargar sucursales");
    }
  }, []);

  const loadProducts = useCallback(async () => {
    try {
      const r = await fetch("/api/productos");
      if (!r.ok) return;
      const data = (await r.json().catch(() => [])) as ProductOption[];
      if (Array.isArray(data)) setProducts(data);
    } catch {
      // La lista de productos es apoyo del formulario; no bloquea la página.
    }
  }, []);

  const loadStoreData = useCallback(async (id: number) => {
    setLoading(true);
    try {
      const [bajosRes, movRes] = await Promise.all([
        fetch(`/api/inventario/bajos?storeId=${id}`),
        fetch(`/api/inventario/movimientos?storeId=${id}&limit=20`),
      ]);
      const bajosData = await bajosRes.json().catch(() => []);
      const movData = await movRes.json().catch(() => []);
      setBajos(asRows(bajosData));
      setMovements(asRows(movData));
    } catch {
      setError("No se pudo cargar el inventario de la sucursal.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStores();
    void loadProducts();
  }, [loadStores, loadProducts]);

  useEffect(() => {
    if (storeId != null) {
      setConversionPreview(null);
      void loadStoreData(storeId);
    }
  }, [storeId, loadStoreData]);

  async function handleMovementSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    if (storeId == null) {
      setError("Selecciona una sucursal.");
      return;
    }
    const productId = Number(movProductId);
    const quantity = Number(movQuantity.replace(",", "."));
    if (!Number.isFinite(productId) || productId <= 0) {
      setError("Selecciona un producto.");
      return;
    }
    if (!Number.isFinite(quantity) || quantity === 0) {
      setError("Ingresa una cantidad válida (en Ajuste puede ser negativa).");
      return;
    }
    if (movType === "COMPRA" && quantity <= 0) {
      setError("En una compra la cantidad debe ser mayor que cero.");
      return;
    }
    if (movType === "TRASPASO" && (!movDestStoreId || Number(movDestStoreId) === storeId)) {
      setError("Selecciona una sucursal destino distinta del origen.");
      return;
    }

    setSaving(true);
    try {
      const body: Record<string, unknown> = {
        type: movType,
        productId,
        storeId,
        quantity,
      };
      if (movUnitCost.trim() !== "") body.unitCost = Number(movUnitCost.replace(",", "."));
      if (movType === "TRASPASO") body.destStoreId = Number(movDestStoreId);
      if (movNotes.trim() !== "") body.notes = movNotes.trim();

      const res = await fetch("/api/inventario/movimientos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "No se pudo registrar el movimiento");
      }
      setSuccess("Movimiento registrado correctamente.");
      setMovQuantity("");
      setMovUnitCost("");
      setMovNotes("");
      await loadStoreData(storeId);
      await loadProducts();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo registrar el movimiento");
    } finally {
      setSaving(false);
    }
  }

  async function previewConversion() {
    if (storeId == null) return;
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/inventario/convertir?storeId=${storeId}`);
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "Error en la vista previa");
      setConversionPreview(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error en la vista previa de conversión");
    }
  }

  async function confirmConversion() {
    if (storeId == null) return;
    setConverting(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/inventario/convertir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeId, confirm: true }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "No se pudo convertir");
      setSuccess(
        `Conversión lista: ${String(data.creados ?? "?")} creados, ${String(data.omitidos ?? "?")} omitidos.`
      );
      setConversionPreview(null);
      await loadStoreData(storeId);
      await loadProducts();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo convertir el catálogo");
    } finally {
      setConverting(false);
    }
  }

  const pendingCount = conversionPreview
    ? asRows(conversionPreview).length
    : null;

  return (
    <div className="flex flex-col h-full space-y-6 overflow-y-auto pb-6">
      <div className="flex flex-wrap justify-between items-center gap-3 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3 text-slate-800">
            <Boxes className="w-7 h-7 text-emerald-600" />
            Inventario
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Kardex, compras, ajustes, mermas, traspasos y conversión del catálogo por sucursal.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm text-slate-500" htmlFor="inv-store">Sucursal</label>
          <select
            id="inv-store"
            value={storeId ?? ""}
            onChange={(e) => setStoreId(e.target.value === "" ? null : Number(e.target.value))}
            className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
          >
            <option value="">Selecciona…</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => storeId != null && void loadStoreData(storeId)}
            className="p-2 rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50"
            title="Actualizar"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" /> {error}
        </div>
      )}
      {success && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl px-4 py-3 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> {success}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <div className="space-y-6">
          <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
              <TrendingDown className="w-5 h-5 text-amber-600" />
              <h2 className="font-semibold text-slate-800">Inventario bajo o negativo</h2>
            </div>
            <div className="p-5">
              {loading ? (
                <p className="text-slate-500 text-sm">Cargando…</p>
              ) : bajos.length === 0 ? (
                <p className="text-slate-500 text-sm">Sin productos bajo el mínimo en esta sucursal.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {bajos.map((row, i) => (
                    <li key={i} className="py-2 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-slate-800">{productNameOf(row)}</p>
                        <p className="text-xs text-slate-500">
                          {textOf(row, ["barcode", "productCode"])}
                          {row.negativo === true ? " · Negativo" : ""}
                          {row.bajoMinimo === true ? " · Bajo mínimo" : ""}
                        </p>
                      </div>
                      <span className={`text-sm font-semibold ${row.negativo === true ? "text-red-600" : "text-amber-600"}`}>
                        {textOf(row, ["stockQuantity", "stock"])}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-800">Registrar movimiento</h2>
              <p className="text-xs text-slate-500 mt-1">
                Compra actualiza el costo promedio. Ajuste admite cantidades negativas. El traspaso mueve entre sucursales.
              </p>
            </div>
            <form onSubmit={handleMovementSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="text-sm text-slate-600">
                  Tipo
                  <select
                    value={movType}
                    onChange={(e) => setMovType(e.target.value as typeof movType)}
                    className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                  >
                    <option value="COMPRA">Compra</option>
                    <option value="AJUSTE">Ajuste</option>
                    <option value="MERMA">Merma</option>
                    <option value="TRASPASO">Traspaso</option>
                  </select>
                </label>
                <label className="text-sm text-slate-600">
                  Producto
                  <select
                    value={movProductId}
                    onChange={(e) => setMovProductId(e.target.value)}
                    className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                    required
                  >
                    <option value="">Selecciona…</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}{p.barcode ? ` (${p.barcode})` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm text-slate-600">
                  Cantidad
                  <input
                    type="number"
                    step="any"
                    value={movQuantity}
                    onChange={(e) => setMovQuantity(e.target.value)}
                    className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2"
                    placeholder={movType === "AJUSTE" ? "Ej.: -2 o 5" : "Ej.: 10"}
                    required
                  />
                </label>
                <label className="text-sm text-slate-600">
                  Costo unitario (compra)
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={movUnitCost}
                    onChange={(e) => setMovUnitCost(e.target.value)}
                    className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2"
                    placeholder="Opcional"
                  />
                </label>
                {movType === "TRASPASO" && (
                  <label className="text-sm text-slate-600">
                    Sucursal destino
                    <select
                      value={movDestStoreId}
                      onChange={(e) => setMovDestStoreId(e.target.value)}
                      className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
                      required
                    >
                      <option value="">Selecciona…</option>
                      {stores
                        .filter((s) => s.id !== storeId)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.code} — {s.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <label className="text-sm text-slate-600">
                  Nota
                  <input
                    type="text"
                    value={movNotes}
                    onChange={(e) => setMovNotes(e.target.value)}
                    className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2"
                    placeholder="Opcional"
                  />
                </label>
              </div>
              <button
                type="submit"
                disabled={saving || storeId == null}
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg"
              >
                {movType === "COMPRA" ? <TrendingUp className="w-4 h-4" /> : <ArrowRightLeft className="w-4 h-4" />}
                {saving ? "Registrando…" : "Registrar movimiento"}
              </button>
            </form>
          </section>

          <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="font-semibold text-slate-800">Convertir catálogo actual</h2>
              <p className="text-xs text-slate-500 mt-1">
                Crea el precio y stock por sucursal desde el catálogo existente. No toca ventas ni clientes. Valida el conteo antes de confirmar.
              </p>
            </div>
            <div className="p-5 space-y-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void previewConversion()}
                  disabled={storeId == null}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Vista previa
                </button>
                <button
                  type="button"
                  onClick={() => void confirmConversion()}
                  disabled={storeId == null || converting}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-sm font-medium"
                >
                  {converting ? "Convirtiendo…" : "Confirmar conversión"}
                </button>
              </div>
              {conversionPreview && (
                <p className="text-sm text-slate-600">
                  Pendientes de conversión:{" "}
                  <strong>{pendingCount != null ? pendingCount : textOf(conversionPreview, ["total", "pendientesCount"])}</strong>
                </p>
              )}
            </div>
          </section>
        </div>

        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="font-semibold text-slate-800">Movimientos recientes</h2>
          </div>
          <div className="p-5">
            {loading ? (
              <p className="text-slate-500 text-sm">Cargando…</p>
            ) : movements.length === 0 ? (
              <p className="text-slate-500 text-sm">Sin movimientos registrados en esta sucursal.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {movements.map((row, i) => (
                  <li key={i} className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-slate-800">{productNameOf(row)}</p>
                      <p className="text-xs text-slate-500">
                        {textOf(row, ["type"])} · {textOf(row, ["notes"], "")}
                        {textOf(row, ["createdAt"]) !== "—"
                          ? ` · ${new Date(String(row.createdAt)).toLocaleString("es-CL")}`
                          : ""}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-slate-700 whitespace-nowrap">
                      {textOf(row, ["quantity"])}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
