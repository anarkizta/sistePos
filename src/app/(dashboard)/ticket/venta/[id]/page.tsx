"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Printer, ArrowLeft } from "lucide-react";
import Swal from "sweetalert2";
import PermissionPrompt from "@/components/PermissionPrompt";

type TicketSale = {
  id: number;
  folio: number | null;
  status: string;
  totalAmount: string;
  paymentMethod: string;
  subtotalNet: string | null;
  exemptAmount: string;
  taxAmount: string;
  discountAmount: string;
  paidAmount: string | null;
  balanceAmount: string;
  createdAt: string;
  customer: { id: number; name: string; rut: string | null } | null;
  user: { id: number; username: string; displayName: string } | null;
  items: Array<{
    id: number;
    productName: string;
    productCode: string | null;
    quantity: string;
    unitPrice: string;
    discountAmount: string;
    priceRule: string;
    returnedQuantity: string;
  }>;
  payments: Array<{
    id: number;
    method: string;
    amount: string;
    comment: string | null;
  }>;
  shift: {
    id: number;
    status: string;
    openedAt: string;
    store: { id: number; code: string; name: string };
    terminal: { id: number; code: string; name: string };
    cashier: { id: number; username: string; displayName: string };
  };
};

function money(value: string | null | undefined): string {
  const n = Number(value ?? 0) || 0;
  return `$${n.toLocaleString("es-CL")}`;
}

export default function TicketVentaPage() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const [data, setData] = useState<TicketSale | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [printing, setPrinting] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<{ action: "CANCEL" | "RETURN"; reason: string; refundMethod?: string } | null>(null);

  // Bloque 5: imprimir en la térmica de caja vía agente local (simulador si no hay agente).
  const printInBox = async () => {
    if (!data) return;
    setPrinting(true);
    setError("");
    try {
      const res = await fetch("/api/impresion/ticket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ saleId: data.id }),
      });
      const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw new Error(
          typeof payload.error === "string" ? payload.error : "No se pudo imprimir en caja"
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo imprimir en caja");
    } finally {
      setPrinting(false);
    }
  };

    const doSaleAction = async (input: { action: "CANCEL" | "RETURN"; reason: string; refundMethod?: string }, authorizationId?: number) => {
    if (!data) return;
    setActionBusy(true);
    try {
      const res = await fetch(`/api/ventas/${data.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: input.action,
          reason: input.reason,
          ...(input.refundMethod ? { refundMethod: input.refundMethod } : {}),
          authorizationId: authorizationId ?? null,
        }),
      });
      const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (res.status === 403 && payload?.supervisorRequired === true && authorizationId === undefined) {
        setPendingAction(input);
        setPromptOpen(true);
        return;
      }
      if (!res.ok) {
        throw new Error(typeof payload?.error === "string" ? payload.error : "No se pudo completar la accion");
      }
      await Swal.fire({ title: input.action === "CANCEL" ? "Venta cancelada" : "Devolucion registrada", icon: "success" });
      window.location.reload();
    } catch (err) {
      await Swal.fire({ title: "No se pudo completar", text: err instanceof Error ? err.message : "Error inesperado", icon: "error" });
    } finally {
      setActionBusy(false);
    }
  };

  const askCancelSale = async () => {
    const r = await Swal.fire({
      title: "Cancelar venta",
      input: "text",
      inputLabel: "Motivo (obligatorio)",
      showCancelButton: true,
      confirmButtonText: "Cancelar venta",
      cancelButtonText: "Volver",
    });
    const reason = typeof r.value === "string" ? r.value.trim() : "";
    if (r.isConfirmed && reason) void doSaleAction({ action: "CANCEL", reason });
  };

  const askReturnSale = async () => {
    const r1 = await Swal.fire({
      title: "Devolver venta",
      input: "text",
      inputLabel: "Motivo (obligatorio)",
      showCancelButton: true,
      confirmButtonText: "Continuar",
      cancelButtonText: "Volver",
    });
    const reason = typeof r1.value === "string" ? r1.value.trim() : "";
    if (!r1.isConfirmed || !reason) return;
    const r2 = await Swal.fire({
      title: "Forma de reembolso",
      input: "select",
      inputOptions: { EFECTIVO: "Efectivo", TARJETA: "Tarjeta", TRANSFERENCIA: "Transferencia", VALE: "Vale" },
      inputValue: "EFECTIVO",
      showCancelButton: true,
      confirmButtonText: "Devolver",
      cancelButtonText: "Volver",
    });
    const refundMethod = typeof r2.value === "string" && r2.value ? r2.value : "EFECTIVO";
    if (r2.isConfirmed) void doSaleAction({ action: "RETURN", reason, refundMethod });
  };

const saleId = useMemo(() => Number(params.id), [params.id]);
  const autoPrint = searchParams.get("autoprint") === "1";

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const r = await fetch(`/api/ventas/${saleId}`);
        const payload = await r.json();
        if (cancelled) return;
        if (!r.ok) {
          setError(typeof payload?.error === "string" ? payload.error : "No se pudo cargar el ticket");
          setData(null);
          return;
        }
        setData(payload as TicketSale);
      } catch {
        if (!cancelled) setError("Error de red");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [saleId]);

  useEffect(() => {
    if (!autoPrint) return;
    if (!data) return;
    const t = window.setTimeout(() => window.print(), 150);
    return () => window.clearTimeout(t);
  }, [autoPrint, data]);

  if (loading) {
    return <div className="text-slate-500">Cargando ticket…</div>;
  }
  if (error) {
    return (
      <div className="space-y-3">
        <p className="text-red-700">{error}</p>
        <Link href="/turnos" className="text-blue-700 underline">
          Volver a Turnos
        </Link>
      </div>
    );
  }
  if (!data) return null;

  const created = new Date(data.createdAt);

  return (
    <div className="max-w-md mx-auto space-y-4">
      <PermissionPrompt
        open={promptOpen}
        requiredPermission="venta_anular"
        context={pendingAction ? { origen: "ticket_venta", accion: pendingAction.action } : {}}
        onClose={() => { setPromptOpen(false); setPendingAction(null); }}
        onApproved={(authorizationId) => {
          setPromptOpen(false);
          const pending = pendingAction;
          setPendingAction(null);
          if (pending) void doSaleAction(pending, authorizationId);
        }}
      />
      <div className="flex items-center justify-between print:hidden">
        <Link href="/turnos" className="inline-flex items-center gap-2 text-slate-700 hover:underline">
          <ArrowLeft className="w-4 h-4" />
          Turnos
        </Link>
        <button
          type="button"
          onClick={() => void printInBox()}
          disabled={printing}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Printer className="w-4 h-4" />
          {printing ? "Imprimiendo…" : "Imprimir en caja"}
        </button>
        <button
          type="button"
          disabled={actionBusy || data.status === "CANCELLED" || data.status === "RETURNED"}
          onClick={() => void askCancelSale()}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 disabled:opacity-40"
        >
          Cancelar venta
        </button>
        <button
          type="button"
          disabled={actionBusy || data.status === "CANCELLED" || data.status === "RETURNED"}
          onClick={() => void askReturnSale()}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-white border border-amber-300 text-amber-700 hover:bg-amber-50 disabled:opacity-40"
        >
          Devolver
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 text-white hover:bg-slate-800"
        >
          <Printer className="w-4 h-4" />
          Imprimir
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm font-mono">
        <div className="text-center space-y-1">
          <div className="text-lg font-bold">{data.shift.store.name}</div>
          <div className="text-xs text-slate-600">
            {data.shift.store.code} · {data.shift.terminal.name} ({data.shift.terminal.code})
          </div>
        </div>

        <hr className="my-4 border-dashed" />

        <div className="space-y-1 text-sm">
          <div className="flex justify-between">
            <span>Boleta</span>
            <span>#{data.folio ?? data.id}</span>
          </div>
          <div className="flex justify-between">
            <span>Fecha</span>
            <span>{created.toLocaleString("es-CL")}</span>
          </div>
          <div className="flex justify-between">
            <span>Cajero</span>
            <span>{data.shift.cashier.displayName}</span>
          </div>
          <div className="flex justify-between">
            <span>Turno</span>
            <span>#{data.shift.id}</span>
          </div>
          {data.customer ? (
            <div className="flex justify-between">
              <span>Cliente</span>
              <span>{data.customer.name}</span>
            </div>
          ) : null}
          {data.status !== "COMPLETED" ? (
            <div className="flex justify-between">
              <span>Estado</span>
              <span>{data.status}</span>
            </div>
          ) : null}
        </div>

        <hr className="my-4 border-dashed" />

        <div className="space-y-2 text-sm">
          {(data.items ?? []).map((item) => {
            const qty = Number(item.quantity) || 0;
            const unit = Number(item.unitPrice) || 0;
            const disc = Number(item.discountAmount) || 0;
            const lineTotal = unit * qty - disc;
            return (
              <div key={item.id} className="flex justify-between gap-2">
                <span className="flex-1">
                  {item.productName} × {qty.toLocaleString("es-CL")}
                  {item.priceRule !== "NORMAL" ? ` (${item.priceRule})` : ""}
                </span>
                <span>{money(String(lineTotal))}</span>
              </div>
            );
          })}
        </div>

        <hr className="my-4 border-dashed" />

        <div className="space-y-2 text-sm">
          {data.subtotalNet != null ? (
            <div className="flex justify-between">
              <span>Neto</span>
              <span>{money(data.subtotalNet)}</span>
            </div>
          ) : null}
          {Number(data.exemptAmount) > 0 ? (
            <div className="flex justify-between">
              <span>Exento</span>
              <span>{money(data.exemptAmount)}</span>
            </div>
          ) : null}
          {Number(data.taxAmount) > 0 ? (
            <div className="flex justify-between">
              <span>IVA 19%</span>
              <span>{money(data.taxAmount)}</span>
            </div>
          ) : null}
          {Number(data.discountAmount) > 0 ? (
            <div className="flex justify-between">
              <span>Descuento</span>
              <span>-{money(data.discountAmount)}</span>
            </div>
          ) : null}
          <div className="flex justify-between font-bold text-base">
            <span>TOTAL</span>
            <span>{money(data.totalAmount)}</span>
          </div>
          {(data.payments ?? []).length > 0 ? (
            (data.payments ?? []).map((payment) => (
              <div key={payment.id} className="flex justify-between">
                <span>Pago {payment.method}</span>
                <span>{money(payment.amount)}</span>
              </div>
            ))
          ) : (
            <div className="flex justify-between">
              <span>Pago</span>
              <span>{data.paymentMethod}</span>
            </div>
          )}
          {Number(data.balanceAmount) > 0 ? (
            <div className="flex justify-between">
              <span>Saldo crédito</span>
              <span>{money(data.balanceAmount)}</span>
            </div>
          ) : null}
        </div>

        <hr className="my-4 border-dashed" />

        <p className="text-center text-xs text-slate-600">
          Gracias por su compra.
        </p>
      </div>

      <style jsx global>{`
        @media print {
          body {
            background: white !important;
          }
          main {
            padding: 0 !important;
          }
        }
      `}</style>
    </div>
  );
}

