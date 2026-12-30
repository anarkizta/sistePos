"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, RefreshCw, Store, MonitorSmartphone } from "lucide-react";
import OpeningDenominationsFields from "@/components/OpeningDenominationsFields";
import PermissionPrompt from "@/components/PermissionPrompt";
import { enqueueSale, syncQueuedSalesNow } from "@/lib/offline-queue";
import {
  createEmptyOpeningQuantities,
  sumOpeningDenominations,
  OPENING_DENOMINATION_CONFIG,
} from "@/lib/opening-denominations";

type Terminal = { id: number; code: string; name: string; storeId: number };
type StoreRow = { id: number; code: string; name: string; terminals: Terminal[] };

type ArqueoRes = {
  shiftId: number;
  status: string;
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

type CashMovementRow = {
  id: number;
  type: "ENTRADA" | "SALIDA";
  amount: string;
  reason: string;
  createdAt: string;
  user: { id: number; username: string; displayName: string } | null;
};

type SaleRow = {
  id: number;
  shiftId: number;
  totalAmount: string;
  paymentMethod: string;
  createdAt: string;
  user: { id: number; username: string; displayName: string } | null;
};

type SalesListRes = {
  shift: { id: number; status: string };
  sales: SaleRow[];
  totals: { paymentMethod: string; count: number; totalAmount: string }[];
};

type ShiftDetail = {
  id: number;
  storeId: number;
  terminalId: number;
  userId: number;
  status: string;
  openedAt: string;
  closedAt: string | null;
  openingCashAmount: string;
  openingDenominationsJson?: Record<string, number> | null;
  closingCashAmount: string | null;
  expectedCash: string | null;
  countedCash: string | null;
  differenceCash: string | null;
  extendedUntil: string | null;
  user: { displayName: string; username: string };
  terminal: { code: string; name: string };
  store: { code: string; name: string };
};

export default function TurnosPage() {
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [loadingStores, setLoadingStores] = useState(true);
  const [storeId, setStoreId] = useState<number | "">("");
  const [terminalId, setTerminalId] = useState<number | "">("");
  const [openingQuantities, setOpeningQuantities] = useState(createEmptyOpeningQuantities);
  const [closingCash, setClosingCash] = useState("0");
  const [current, setCurrent] = useState<ShiftDetail | null>(null);
  const [list, setList] = useState<ShiftDetail[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [arqueo, setArqueo] = useState<ArqueoRes | null>(null);
  const [salesRes, setSalesRes] = useState<SalesListRes | null>(null);
  const [movements, setMovements] = useState<CashMovementRow[]>([]);
  const [movType, setMovType] = useState<"ENTRADA" | "SALIDA">("SALIDA");
  const [movAmount, setMovAmount] = useState("");
  const [movReason, setMovReason] = useState("");
  const [movRequiresAuth, setMovRequiresAuth] = useState(false);
  const [extendUntil, setExtendUntil] = useState("");
  const [promptOpen, setPromptOpen] = useState(false);
  const [pendingMovement, setPendingMovement] = useState<{
    shiftId: number;
    type: "ENTRADA" | "SALIDA";
    amount: number;
    reason: string;
  } | null>(null);
  const [pendingReopenId, setPendingReopenId] = useState<number | null>(null);

  const terminals = useMemo(() => {
    const s = stores.find((x) => x.id === storeId);
    return s?.terminals ?? [];
  }, [stores, storeId]);

  const openingTotal = useMemo(
    () => sumOpeningDenominations(openingQuantities),
    [openingQuantities],
  );

  const loadStores = useCallback(() => {
    setLoadingStores(true);
    fetch("/api/tiendas")
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Error al cargar sucursales");
        return data as StoreRow[];
      })
      .then((data) => {
        setStores(data);
        if (data.length === 1) {
          setStoreId(data[0].id);
          if (data[0].terminals.length === 1) setTerminalId(data[0].terminals[0].id);
        }
      })
      .catch((e) => setError(e instanceof Error ? e.message : "Error"))
      .finally(() => setLoadingStores(false));
  }, []);

  const refreshShift = useCallback(() => {
    if (!storeId || !terminalId) {
      setCurrent(null);
      return;
    }
    fetch(`/api/turnos/actual?storeId=${storeId}&terminalId=${terminalId}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Error");
        return data.shift as ShiftDetail | null;
      })
      .then(setCurrent)
      .catch(() => setCurrent(null));
  }, [storeId, terminalId]);

  const refreshList = useCallback(() => {
    const q = storeId ? `?storeId=${storeId}&limit=20` : "?limit=20";
    fetch(`/api/turnos${q}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error ?? "Error");
        return data as ShiftDetail[];
      })
      .then(setList)
      .catch(() => setList([]));
  }, [storeId]);

  useEffect(() => {
    loadStores();
  }, [loadStores]);

  useEffect(() => {
    fetch("/api/configuracion/caja")
      .then(async (r) => {
        const data = await r.json();
        if (r.ok) setMovRequiresAuth(Boolean(data.requiereAutorizacionMovimiento));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshShift();
  }, [refreshShift]);

  useEffect(() => {
    refreshList();
  }, [refreshList]);

  useEffect(() => {
    if (!current?.id) {
      setArqueo(null);
      setSalesRes(null);
      setMovements([]);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const r = await fetch(`/api/turnos/${current.id}/arqueo`);
        const data = await r.json();
        if (cancelled) return;
        if (r.ok) setArqueo(data as ArqueoRes);
        else setArqueo(null);
      } catch {
        if (!cancelled) setArqueo(null);
      }
    })();
    void (async () => {
      try {
        const r = await fetch(`/api/ventas?shiftId=${current.id}&limit=50`);
        const data = await r.json();
        if (cancelled) return;
        if (r.ok) setSalesRes(data as SalesListRes);
        else setSalesRes(null);
      } catch {
        if (!cancelled) setSalesRes(null);
      }
    })();
    void (async () => {
      try {
        const r = await fetch(`/api/turnos/${current.id}/movimientos`);
        const data = await r.json();
        if (cancelled) return;
        if (r.ok && Array.isArray(data)) setMovements(data as CashMovementRow[]);
        else setMovements([]);
      } catch {
        if (!cancelled) setMovements([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [current?.id]);

  const closingCounted = Number(closingCash.replace(",", ".")) || 0;
  const diferenciaPreview =
    arqueo != null ? closingCounted - arqueo.expectedCashInDrawer : null;

  useEffect(() => {
    if (!storeId || !terminalId) return;
    localStorage.setItem("sp_context_store", String(storeId));
    localStorage.setItem("sp_context_terminal", String(terminalId));
    const t = setTimeout(() => {
      fetch("/api/auth/context", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeId, terminalId }),
      }).catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [storeId, terminalId]);

  const fmtCLP = (v: number | string) => `$${Number(v).toLocaleString("es-CL")}`;

  const refreshArqueoData = async (shiftId: number) => {
    try {
      const r = await fetch(`/api/turnos/${shiftId}/arqueo`);
      const data = await r.json();
      if (r.ok) setArqueo(data as ArqueoRes);
    } catch {}
    try {
      const r = await fetch(`/api/turnos/${shiftId}/movimientos`);
      const data = await r.json();
      if (r.ok && Array.isArray(data)) setMovements(data as CashMovementRow[]);
    } catch {}
  };

  const submitMovement = async (
    payload: { shiftId: number; type: "ENTRADA" | "SALIDA"; amount: number; reason: string },
    authorizationId?: number,
  ) => {
    setBusy(true);
    setError(null);
    const clientMutationId =
      (payload as { clientMutationId?: string }).clientMutationId ??
      (typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      await enqueueSale({
        clientMutationId,
        type: payload.type,
        amount: payload.amount,
        reason: payload.reason,
        __endpoint: "movimiento",
        __shiftId: payload.shiftId,
      }).catch(() => undefined);
      setMovAmount("");
      setMovReason("");
      setSuccessMsg("Sin conexión: el movimiento quedó guardado para sincronizar.");
      setBusy(false);
      return;
    }
    try {
      const res = await fetch(`/api/turnos/${payload.shiftId}/movimientos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: payload.type,
          amount: payload.amount,
          reason: payload.reason,
          clientMutationId,
          authorizationId: authorizationId ?? null,
        }),
      });
      const data = await res.json();
      if (res.status === 403 && data.supervisorRequired) {
        setPendingMovement(payload);
        setPromptOpen(true);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "No se pudo registrar el movimiento");
      setMovAmount("");
      setMovReason("");
      setSuccessMsg("Movimiento de caja registrado.");
      await refreshArqueoData(payload.shiftId);
    } catch (err) {
      if (err instanceof TypeError) {
        await enqueueSale({
          clientMutationId,
          type: payload.type,
          amount: payload.amount,
          reason: payload.reason,
          __endpoint: "movimiento",
          __shiftId: payload.shiftId,
        }).catch(() => undefined);
        setMovAmount("");
        setMovReason("");
        setSuccessMsg("Sin conexión: el movimiento quedó guardado para sincronizar.");
      } else {
        setError(err instanceof Error ? err.message : "Error");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleMovimientoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!current) return;
    const amount = Number(movAmount.replace(",", "."));
    if (!(amount > 0)) {
      setError("Ingresa un monto mayor a $0 para el movimiento.");
      return;
    }
    if (movReason.trim().length < 3) {
      setError("Ingresa un motivo o comentario para el movimiento.");
      return;
    }
    void submitMovement({
      shiftId: current.id,
      type: movType,
      amount,
      reason: movReason.trim(),
    });
  };

    const printCorte = async (shiftId: number) => {
    setError("");
    try {
      const res = await fetch("/api/impresion/corte", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shiftId }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "No se pudo enviar el corte a imprimir");
      setSuccessMsg(typeof data.message === "string" ? data.message : "Corte enviado a imprimir.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo imprimir el corte");
    }
  };

const reopenShift = async (shiftId: number, authorizationId?: number) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/turnos/${shiftId}/reabrir`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ authorizationId: authorizationId ?? null }),
      });
      const data = await res.json();
      if (res.status === 403 && data.supervisorRequired) {
        setPendingReopenId(shiftId);
        setPromptOpen(true);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "No se pudo reabrir el turno");
      setSuccessMsg("Turno reabierto.");
      refreshShift();
      refreshList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

    useEffect(() => {
    const run = () => {
      void syncQueuedSalesNow()
        .then((n) => {
          if (n > 0) {
            setSuccessMsg("Movimientos guardados sincronizados.");
            if (current?.id) void refreshArqueoData(current.id);
          }
        })
        .catch(() => undefined);
    };
    run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, [current?.id]);

const extenderTurno = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!current || !extendUntil) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/turnos/${current.id}/extender`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ extendedUntil: new Date(extendUntil).toISOString() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo extender el turno");
      setSuccessMsg("Turno extendido.");
      setExtendUntil("");
      refreshShift();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  const abrirTurno = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!storeId || !terminalId) {
      setError("Selecciona sucursal y caja.");
      return;
    }
    if (openingTotal <= 0) {
      setError("Ingresa al menos una denominacion para que el fondo sea mayor a $0.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/turnos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storeId,
          terminalId,
          openingDenominations: openingQuantities,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo abrir el turno");
      setOpeningQuantities(createEmptyOpeningQuantities());
      refreshShift();
      refreshList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  const cerrarTurno = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!current) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/turnos/${current.id}/cerrar`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          closingCashAmount: Number(closingCash.replace(",", ".")) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo cerrar el turno");
      setClosingCash("0");
      setArqueo(null);
      const rep = data.report as
        | {
            difference: number;
            expectedCashInDrawer: number;
            salesCash: number;
          }
        | undefined;
      if (rep && typeof rep.difference === "number") {
        const sign = rep.difference === 0 ? "" : rep.difference > 0 ? "sobra" : "falta";
        const abs = Math.abs(rep.difference);
        setSuccessMsg(
          `Turno cerrado. Efectivo esperado en caja: $${Number(rep.expectedCashInDrawer).toLocaleString("es-CL")}. ` +
            (rep.difference === 0
              ? "Arqueo cuadrado."
              : `Diferencia: ${sign} $${abs.toLocaleString("es-CL")} (contado vs esperado).`),
        );
        window.setTimeout(() => setSuccessMsg(null), 12000);
      }
      refreshShift();
      refreshList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col h-full space-y-6">
      <div className="flex justify-between items-center bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3 text-slate-800">
            <Clock className="w-7 h-7 text-blue-500" />
            Turnos y caja
          </h1>
          <p className="text-slate-500 mt-1">
            Apertura, cierre y arqueo por sucursal y caja. Una caja solo puede tener un turno abierto.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            loadStores();
            refreshShift();
            refreshList();
          }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700"
        >
          <RefreshCw className="w-4 h-4" />
          Actualizar
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-xl text-sm">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-sm">
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
          <h2 className="font-semibold text-slate-800 flex items-center gap-2">
            <Store className="w-5 h-5 text-slate-500" />
            Sucursal y caja
          </h2>
          {loadingStores ? (
            <p className="text-slate-500 text-sm">Cargando...</p>
          ) : stores.length === 0 ? (
            <p className="text-amber-700 text-sm">
              No tienes sucursales asignadas. Un administrador debe vincularte en{" "}
              <code className="bg-slate-100 px-1 rounded">store_user</code> o asignarte rol supervisor.
              Ejecuta <code className="bg-slate-100 px-1 rounded">npx prisma db seed</code> para sucursal
              PRINCIPAL y enlace del admin.
            </p>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Sucursal</label>
                <select
                  value={storeId === "" ? "" : String(storeId)}
                  onChange={(e) => {
                    const v = e.target.value ? Number(e.target.value) : "";
                    setStoreId(v);
                    setTerminalId("");
                  }}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                >
                  <option value="">Seleccionar...</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Caja</label>
                <select
                  value={terminalId === "" ? "" : String(terminalId)}
                  onChange={(e) => setTerminalId(e.target.value ? Number(e.target.value) : "")}
                  disabled={!storeId}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 disabled:opacity-50"
                >
                  <option value="">Seleccionar...</option>
                  {terminals.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.code})
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-4">
          <h2 className="font-semibold text-slate-800 flex items-center gap-2">
            <MonitorSmartphone className="w-5 h-5 text-slate-500" />
            Turno en esta caja
          </h2>
          {!storeId || !terminalId ? (
            <p className="text-slate-500 text-sm">Elige sucursal y caja.</p>
          ) : current ? (
            <div className="space-y-3 text-sm">
              <p>
                <span className="text-slate-500">Estado:</span>{" "}
                <span className="font-semibold text-emerald-600">Abierto</span>
              </p>
              <p>
                <span className="text-slate-500">Cajero:</span>{" "}
                {current.user.displayName} ({current.user.username})
              </p>
              <p>
                <span className="text-slate-500">Apertura:</span>{" "}
                {new Date(current.openedAt).toLocaleString("es-CL")}
              </p>
              <p>
                <span className="text-slate-500">Fondo inicial:</span> $
                {Number(current.openingCashAmount).toLocaleString("es-CL")}
              </p>
              {current.extendedUntil && (
                <p>
                  <span className="text-slate-500">Extendido hasta:</span>{" "}
                  {new Date(current.extendedUntil).toLocaleString("es-CL")}
                </p>
              )}
              <div className="flex items-end gap-2">
                <label className="block text-xs font-medium text-slate-600 flex-1">
                  Extender turno hasta
                  <input
                    type="datetime-local"
                    value={extendUntil}
                    onChange={(e) => setExtendUntil(e.target.value)}
                    className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy || !extendUntil}
                  onClick={extenderTurno}
                  className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-medium hover:bg-slate-50 disabled:opacity-50"
                >
                  Extender
                </button>
              </div>
              {(() => {
                const j = current.openingDenominationsJson;
                if (!j || typeof j !== "object") return null;
                const rows = OPENING_DENOMINATION_CONFIG.map(({ value, label }) => {
                  const k = String(value);
                  const q = Math.floor(Number(j[k] ?? 0));
                  if (!q || q < 0) return null;
                  return (
                    <li key={k} className="flex justify-between gap-4">
                      <span>{label}</span>
                      <span>
                        {q} × ${value.toLocaleString("es-CL")} = $
                        {(q * value).toLocaleString("es-CL")}
                      </span>
                    </li>
                  );
                }).filter(Boolean);
                if (rows.length === 0) return null;
                return (
                  <details className="rounded-lg border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs">
                    <summary className="cursor-pointer font-medium text-slate-700">
                      Desglose por denominacion
                    </summary>
                    <ul className="mt-2 space-y-1 font-mono text-slate-600">{rows}</ul>
                  </details>
                );
              })()}
              <form onSubmit={cerrarTurno} className="pt-2 space-y-3 border-t border-slate-100">
                {arqueo && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50/90 p-3 space-y-2 text-xs text-slate-700">
                    <p className="font-semibold text-slate-800 text-sm">Resumen para arqueo</p>
                    <div className="flex justify-between gap-2">
                      <span>Fondo de apertura</span>
                      <span className="font-mono font-medium">
                        ${arqueo.openingCash.toLocaleString("es-CL")}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>Ventas en efectivo (turno)</span>
                      <span className="font-mono font-medium text-emerald-800">
                        + ${arqueo.salesCash.toLocaleString("es-CL")}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 text-slate-500">
                      <span>Ventas tarjeta (referencia, no van en caja)</span>
                      <span className="font-mono">${arqueo.salesCard.toLocaleString("es-CL")}</span>
                    </div>
                    <div className="flex justify-between gap-2 text-slate-500">
                      <span>Transferencia (referencia)</span>
                      <span className="font-mono">{fmtCLP(arqueo.salesTransfer ?? 0)}</span>
                    </div>
                    <div className="flex justify-between gap-2 text-slate-500">
                      <span>Vales (referencia)</span>
                      <span className="font-mono">{fmtCLP(arqueo.salesVale ?? 0)}</span>
                    </div>
                    <div className="flex justify-between gap-2 text-slate-500">
                      <span>A crédito (no entra a caja)</span>
                      <span className="font-mono">{fmtCLP(arqueo.salesCredit ?? 0)}</span>
                    </div>
                    <div className="flex justify-between gap-2 text-slate-700">
                      <span>Movimientos netos de caja</span>
                      <span className="font-mono">
                        {arqueo.cashMovementsNet >= 0 ? "+" : "−"}
                        {fmtCLP(Math.abs(arqueo.cashMovementsNet ?? 0))}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 pt-2 border-t border-slate-200 font-semibold text-slate-900">
                      <span>Efectivo esperado en caja</span>
                      <span className="font-mono text-blue-700">
                        ${arqueo.expectedCashInDrawer.toLocaleString("es-CL")}
                      </span>
                    </div>
                    <p className="text-slate-500 pt-1 leading-relaxed">
                      Cuenta solo el efectivo físico y compáralo con el esperado. La diferencia debe
                      reflejar faltantes o sobrantes reales frente a apertura + cobros en efectivo.
                    </p>
                  </div>
                )}
                <label className="block text-sm font-medium text-slate-700">
                  Efectivo contado al cierre
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={closingCash}
                  onChange={(e) => setClosingCash(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
                {diferenciaPreview !== null && (
                  <p
                    className={`text-sm font-medium ${
                      diferenciaPreview === 0
                        ? "text-emerald-700"
                        : diferenciaPreview > 0
                          ? "text-amber-700"
                          : "text-red-700"
                    }`}
                  >
                    Diferencia (contado − esperado):{" "}
                    {diferenciaPreview === 0
                      ? "$0 — cuadrado"
                      : diferenciaPreview > 0
                        ? `+$${diferenciaPreview.toLocaleString("es-CL")} (sobra en caja)`
                        : `−$${Math.abs(diferenciaPreview).toLocaleString("es-CL")} (falta en caja)`}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 disabled:opacity-50"
                >
                  Cerrar turno
                </button>
                <p className="text-xs text-slate-400">
                  Un supervisor con permiso de arqueo puede cerrar el turno de otro cajero desde aqui
                  usando la misma accion.
                </p>
              </form>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <p className="text-sm font-semibold text-slate-800">Movimientos de caja</p>
                {movRequiresAuth && (
                  <p className="text-xs text-amber-700">
                    Estos movimientos requieren autorización de supervisor.
                  </p>
                )}
                <form
                  onSubmit={handleMovimientoSubmit}
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end"
                >
                  <label className="block text-xs font-medium text-slate-600">
                    Tipo
                    <select
                      value={movType}
                      onChange={(e) => setMovType(e.target.value as "ENTRADA" | "SALIDA")}
                      className="mt-1 w-full border border-slate-300 rounded-lg px-2 py-2 text-sm"
                    >
                      <option value="SALIDA">Salida</option>
                      <option value="ENTRADA">Entrada</option>
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    Monto
                    <input
                      type="number"
                      min={0}
                      step="1"
                      value={movAmount}
                      onChange={(e) => setMovAmount(e.target.value)}
                      placeholder="$"
                      className="mt-1 w-full border border-slate-300 rounded-lg px-2 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    Motivo
                    <input
                      type="text"
                      value={movReason}
                      onChange={(e) => setMovReason(e.target.value)}
                      placeholder="Ej: pago a proveedor"
                      className="mt-1 w-full border border-slate-300 rounded-lg px-2 py-2 text-sm"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-3 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 disabled:opacity-50"
                  >
                    Registrar
                  </button>
                </form>
                {movements.length > 0 ? (
                  <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-xs">
                    {movements.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <span>
                          <span
                            className={`font-semibold ${m.type === "ENTRADA" ? "text-emerald-700" : "text-red-700"}`}
                          >
                            {m.type}
                          </span>{" "}
                          <span className="text-slate-600">{m.reason}</span>
                          <span className="text-slate-400">
                            {" "}
                            · {m.user?.displayName ?? ""} ·{" "}
                            {new Date(m.createdAt).toLocaleTimeString("es-CL")}
                          </span>
                        </span>
                        <span className="font-mono font-medium">
                          {m.type === "ENTRADA" ? "+" : "−"}
                          {fmtCLP(Math.abs(Number(m.amount ?? 0)))}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500">Sin movimientos registrados en este turno.</p>
                )}
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-slate-800">Ventas del turno</p>
                  <button
                    type="button"
                    onClick={() => {
                      if (!current?.id) return;
                      fetch(`/api/ventas?shiftId=${current.id}&limit=50`)
                        .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
                        .then(({ ok, d }) => setSalesRes(ok ? (d as SalesListRes) : null))
                        .catch(() => setSalesRes(null));
                    }}
                    className="text-xs px-2 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700"
                  >
                    Actualizar
                  </button>
                </div>

                {salesRes ? (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                      {salesRes.totals.map((t) => (
                        <div key={t.paymentMethod} className="rounded-lg border border-slate-200 bg-white p-2">
                          <div className="text-slate-500">{t.paymentMethod}</div>
                          <div className="font-mono font-semibold text-slate-800">
                            ${Number(t.totalAmount).toLocaleString("es-CL")}
                          </div>
                          <div className="text-slate-400">{t.count} ventas</div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-lg border border-slate-200 overflow-hidden">
                      <table className="w-full text-xs">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            <th className="text-left px-2 py-2">ID</th>
                            <th className="text-left px-2 py-2">Hora</th>
                            <th className="text-left px-2 py-2">Pago</th>
                            <th className="text-right px-2 py-2">Total</th>
                            <th className="text-right px-2 py-2">Ticket</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {salesRes.sales.map((s) => (
                            <tr key={s.id} className="hover:bg-slate-50">
                              <td className="px-2 py-2 font-mono">{s.id}</td>
                              <td className="px-2 py-2">
                                {new Date(s.createdAt).toLocaleTimeString("es-CL")}
                              </td>
                              <td className="px-2 py-2">{s.paymentMethod}</td>
                              <td className="px-2 py-2 text-right font-mono">
                                ${Number(s.totalAmount).toLocaleString("es-CL")}
                              </td>
                              <td className="px-2 py-2 text-right">
                                <a
                                  className="text-blue-700 hover:underline"
                                  href={`/ticket/venta/${s.id}?autoprint=1`}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  Imprimir
                                </a>
                              </td>
                            </tr>
                          ))}
                          {salesRes.sales.length === 0 && (
                            <tr>
                              <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                                Sin ventas registradas en este turno.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-slate-500">
                    No se pudo cargar el listado de ventas (permiso o error de red).
                  </p>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={abrirTurno} className="space-y-4">
              <p className="text-slate-500 text-sm">No hay turno abierto en esta caja.</p>
              <OpeningDenominationsFields
                quantities={openingQuantities}
                onChange={setOpeningQuantities}
                disabled={busy}
              />
              <button
                type="submit"
                disabled={busy || openingTotal <= 0}
                className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-50"
              >
                Abrir turno
              </button>
            </form>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 font-semibold text-slate-800">
          Ultimos turnos {storeId ? "(sucursal seleccionada)" : "(tus turnos)"}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500">
              <tr>
                <th className="p-3">ID</th>
                <th className="p-3">Cajero</th>
                <th className="p-3">Caja</th>
                <th className="p-3">Estado</th>
                <th className="p-3">Apertura</th>
                <th className="p-3">Fondo ini.</th>
                <th className="p-3">Cierre</th>
                <th className="p-3">Diferencia</th>
                <th className="p-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="p-3 font-mono">{s.id}</td>
                  <td className="p-3">{s.user.displayName}</td>
                  <td className="p-3">
                    {s.store.code}/{s.terminal.code}
                  </td>
                  <td className="p-3">
                    {s.status === "OPEN" ? (
                      <span className="text-emerald-600 font-medium">Abierto</span>
                    ) : (
                      <span className="text-slate-500">Cerrado</span>
                    )}
                  </td>
                  <td className="p-3 whitespace-nowrap">
                    {new Date(s.openedAt).toLocaleString("es-CL")}
                  </td>
                  <td className="p-3">${Number(s.openingCashAmount).toLocaleString("es-CL")}</td>
                  <td className="p-3">
                    {s.closingCashAmount != null
                      ? `$${Number(s.closingCashAmount).toLocaleString("es-CL")}`
                      : "—"}
                  </td>
                  <td className="p-3 font-mono">
                    {s.differenceCash != null ? (
                      <span
                        className={
                          Number(s.differenceCash) === 0
                            ? "text-emerald-700"
                            : Number(s.differenceCash) > 0
                              ? "text-amber-700"
                              : "text-red-700"
                        }
                      >
                        {Number(s.differenceCash) > 0 ? "+" : ""}
                        {fmtCLP(Number(s.differenceCash))}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="p-3 text-right">
                                        <button type="button" disabled={busy} onClick={() => void printCorte(s.id)} className="text-xs px-2 py-1 mr-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 disabled:opacity-50">
                      Corte
                    </button>
                    {s.status === "CLOSED" ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void reopenShift(s.id)}
                        className="text-xs px-2 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700 disabled:opacity-50"
                      >
                        Reabrir
                      </button>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
              {list.length === 0 && (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-500">
                    Sin registros.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PermissionPrompt
        open={promptOpen}
        requiredPermission="turno_arqueo"
        context={
          pendingMovement
            ? {
                origen: "movimiento_caja",
                turnoId: pendingMovement.shiftId,
                tipo: pendingMovement.type,
                monto: pendingMovement.amount,
              }
            : pendingReopenId != null
              ? { origen: "reapertura_turno", turnoId: pendingReopenId }
              : {}
        }
        onClose={() => {
          setPromptOpen(false);
          setPendingMovement(null);
          setPendingReopenId(null);
        }}
        onApproved={(authorizationId) => {
          if (pendingMovement) {
            const payload = pendingMovement;
            setPendingMovement(null);
            void submitMovement(payload, authorizationId);
          } else if (pendingReopenId != null) {
            const shiftId = pendingReopenId;
            setPendingReopenId(null);
            void reopenShift(shiftId, authorizationId);
          }
        }}
      />
    </div>
  );
}
