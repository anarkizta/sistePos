"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import {
  Search,
  ShoppingCart,
  CreditCard,
  Banknote,
  Trash2,
  Plus,
  Minus,
  Lock,
  Store,
  Landmark,
} from "lucide-react";

type Product = {
  id: number;
  barcode: string | null;
  name: string;
  price: string;
  stock: number;
  salePrice?: string | null;
  stockQuantity?: string | null;
  storeProductId?: number | null;
  wholesalePrice?: string | null;
  taxExempt?: boolean;
  type?: string;
};

type PaymentMethod = "EFECTIVO" | "TARJETA" | "TRANSFERENCIA" | "CREDITO";

function effectivePrice(p: Product): number {
  return parseFloat(p.salePrice ?? p.price) || 0;
}

function effectiveStock(p: Product): number {
  return p.stockQuantity != null ? Number(p.stockQuantity) || 0 : p.stock;
}

type HeldTicket = { id: string; label: string; createdAt: string; cart: CartItem[] };
type CustomerLite = { id: number; name: string; rut: string | null };

type CartItem = Product & { quantity: number; cartItemId: string };

import Swal from "sweetalert2";
import PermissionPrompt from "@/components/PermissionPrompt";
import {
  bumpSaleAttempt,
  countQueuedSales,
  enqueueSale,
  listQueuedSales,
  loadCatalog,
  removeQueuedSale,
  saveCatalog,
  syncQueuedSalesNow,
} from "@/lib/offline-queue";

type MeResponse = {
  session: {
    storeId: number | null;
    terminalId: number | null;
    shiftId: number | null;
    shift: { id: number; status: string } | null;
  } | null;
  permissions: string[];
};

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [meLoading, setMeLoading] = useState(true);
  const [me, setMe] = useState<MeResponse | null>(null);
  const mutationIdRef = useRef<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator === "undefined" ? true : navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [payAmounts, setPayAmounts] = useState<Record<string, string>>({});
  const [tenderedCash, setTenderedCash] = useState("");
  const [customers, setCustomers] = useState<CustomerLite[]>([]);
  const [creditCustomerId, setCreditCustomerId] = useState("");
  const [discountInput, setDiscountInput] = useState("");
  const [discountAuthId, setDiscountAuthId] = useState<number | null>(null);
  const [discountPromptOpen, setDiscountPromptOpen] = useState(false);
  const [heldTickets, setHeldTickets] = useState<HeldTicket[]>([]);

  const loadMe = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      const data = (await res.json()) as MeResponse;
      setMe(data);
    } catch {
      setMe(null);
    } finally {
      setMeLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMe();
    const onFocus = () => {
      void loadMe();
    };
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, [loadMe]);

  const posBlock = useMemo(() => {
    if (meLoading) {
      return { blocked: false as const, reason: null as null, loading: true };
    }
    if (!me?.session) {
      return { blocked: true as const, reason: "no_context" as const, loading: false };
    }
    const perms = new Set(me.permissions ?? []);
    if (!perms.has("venta_cobrar")) {
      return { blocked: false as const, reason: null, loading: false };
    }
    const { storeId, terminalId, shift } = me.session;
    if (!storeId || !terminalId) {
      return { blocked: true as const, reason: "no_context" as const, loading: false };
    }
    if (!shift || shift.status !== "OPEN") {
      return { blocked: true as const, reason: "no_shift" as const, loading: false };
    }
    return { blocked: false as const, reason: null, loading: false };
  }, [me, meLoading]);

  useEffect(() => {
    fetch("/api/productos")
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          const msg =
            data && typeof data === "object" && "error" in data
              ? String((data as Record<string, unknown>).error)
              : "No se pudieron cargar productos";
          throw new Error(msg);
        }
        if (!Array.isArray(data)) {
          throw new Error("Respuesta invalida de /api/productos (se esperaba un arreglo)");
        }
        return data as Product[];
      })
      .then((data) => {
        setProducts(data);
        void saveCatalog(null, data);
      })
      .catch(async (err) => {
        console.error(err);
        const saved = await loadCatalog(null).catch(() => null);
        if (saved && Array.isArray(saved.products)) {
          setProducts(saved.products as Product[]);
        }
      });
  }, []);

  // Sincronización offline: envía ventas encoladas y limpia solo las aceptadas.
  const refreshPendingCount = useCallback(async () => {
    try {
      setPendingCount(await countQueuedSales());
    } catch {
      // IndexedDB no disponible en este navegador.
    }
  }, []);

  const syncQueuedSales = useCallback(async () => {
    setSyncing(true);
    try {
      await syncQueuedSalesNow();
    } finally {
      setSyncing(false);
      await refreshPendingCount();
    }
  }, [refreshPendingCount]);

  useEffect(() => {
    void refreshPendingCount();
    void syncQueuedSales();
  }, [refreshPendingCount, syncQueuedSales]);

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      void syncQueuedSales();
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [syncQueuedSales]);

    useEffect(() => {
    try {
      const raw = localStorage.getItem("sistepos-held-tickets");
      if (raw) {
        const parsed = JSON.parse(raw) as HeldTicket[];
        if (Array.isArray(parsed)) setHeldTickets(parsed);
      }
    } catch {
      // tickets en espera locales no disponibles
    }
    fetch("/api/clientes")
      .then(async (r) => {
        if (!r.ok) return;
        const data = await r.json().catch(() => null);
        if (Array.isArray(data)) {
          setCustomers((data as CustomerLite[]).map((c) => ({ id: Number(c.id), name: String(c.name ?? ""), rut: c.rut ?? null })));
        }
      })
      .catch(() => undefined);
  }, []);

  const persistHeld = (list: HeldTicket[]) => {
    setHeldTickets(list);
    try {
      localStorage.setItem("sistepos-held-tickets", JSON.stringify(list));
    } catch {
      // almacenamiento local no disponible
    }
  };

  const saveHeldTicket = () => {
    if (cart.length === 0) return;
    persistHeld([...heldTickets, { id: String(Date.now()), label: `Ticket ${heldTickets.length + 1}`, createdAt: new Date().toISOString(), cart }]);
    setCart([]);
    mutationIdRef.current = null;
  };

  const resumeHeldTicket = (id: string) => {
    const ticket = heldTickets.find((x) => x.id === id);
    if (!ticket) return;
    setCart(ticket.cart);
    mutationIdRef.current = null;
    persistHeld(heldTickets.filter((x) => x.id !== id));
  };

  const removeHeldTicket = (id: string) => {
    persistHeld(heldTickets.filter((x) => x.id !== id));
  };

const filteredProducts = Array.isArray(products)
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          (p.barcode && p.barcode.includes(searchTerm)),
      )
    : [];

  const addToCart = (product: Product) => {
    if (posBlock.blocked) return;
    setCart((prev) => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        return prev.map(item => 
          item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { ...product, quantity: 1, cartItemId: Math.random().toString(36).substr(2, 9) }];
    });
  };

  const updateQuantity = (cartItemId: string, delta: number) => {
    if (posBlock.blocked) return;
    setCart((prev) =>
      prev.map((item) => {
        if (item.cartItemId === cartItemId) {
          const newQ = item.quantity + delta;
          return newQ > 0 ? { ...item, quantity: newQ } : item;
        }
        return item;
      }),
    );
  };

  const setQuantity = (cartItemId: string, value: string) => {
    if (posBlock.blocked) return;
    const qty = parseFloat(value.replace(",", "."));
    setCart((prev) =>
      prev.map((item) =>
        item.cartItemId === cartItemId && Number.isFinite(qty) && qty > 0
          ? { ...item, quantity: qty }
          : item,
      ),
    );
  };

  const removeItem = (cartItemId: string) => {
    if (posBlock.blocked) return;
    setCart((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  };

  const total = useMemo(
    () => cart.reduce((sum, item) => sum + effectivePrice(item) * item.quantity, 0),
    [cart],
  );

    const vueltoEstimate = (() => {
    const discount = discountInput.trim() ? Number(discountInput.replace(",", ".")) || 0 : 0;
    const payable = Math.max(0, total - discount);
    const tendered = Number(String(tenderedCash).replace(",", ".")) || 0;
    if (tendered <= 0) return 0;
    const others = ["TARJETA", "TRANSFERENCIA", "CREDITO"].reduce((sum, m) => sum + (Number(String(payAmounts[m] ?? "").replace(",", ".")) || 0), 0);
    return Math.max(0, Math.round((tendered - Math.max(0, payable - others)) * 100) / 100);
  })();

const procesarPago = (paymentMethod: PaymentMethod) => {
    if (posBlock.blocked || cart.length === 0) return;
    const metodoLabel =
      paymentMethod === "EFECTIVO"
        ? "Efectivo"
        : paymentMethod === "TARJETA"
          ? "Tarjeta"
          : "Transferencia";
    Swal.fire({
      title: `Pago con ${metodoLabel}`,
      text: `¿Confirmar pago por $${total.toLocaleString("es-CL")}? El servidor recalculará el total.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#2563eb',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Sí, cobrar'
    }).then(async (result) => {
      if (!result.isConfirmed) return;
      if (!mutationIdRef.current) {
        mutationIdRef.current =
          typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      }
              const payEntries = (["EFECTIVO", "TARJETA", "TRANSFERENCIA", "CREDITO"] as const)
          .map((m) => ({ method: m, amount: payAmounts[m]?.trim() ? Number(String(payAmounts[m]).replace(",", ".")) : undefined }))
          .filter((p) => p.method === paymentMethod || p.amount !== undefined);
        const discountAmt = discountInput.trim() ? Number(discountInput.replace(",", ".")) : 0;
        if (!Number.isFinite(discountAmt) || discountAmt < 0) {
          void Swal.fire({ title: "Descuento invalido", icon: "error" });
          return;
        }
        if (discountAmt > 0 && discountAuthId == null) {
          void Swal.fire({ title: "Descuento sin autorizar", text: "Usa el boton Autorizar descuento (supervisor) antes de cobrar.", icon: "warning" });
          return;
        }
        if (discountAmt > total) {
          void Swal.fire({ title: "Descuento invalido", text: "El descuento supera el total.", icon: "error" });
          return;
        }
        const creditAmt = payEntries.find((p) => p.method === "CREDITO")?.amount ?? 0;
        if ((paymentMethod === "CREDITO" || creditAmt > 0) && !creditCustomerId) {
          void Swal.fire({ title: "Selecciona el cliente", text: "El credito requiere un cliente.", icon: "warning" });
          return;
        }
        const paymentRows = payEntries.map((p) => (p.method === paymentMethod || p.amount === undefined ? { method: p.method } : { method: p.method, amount: p.amount }));
const salePayload: Record<string, unknown> = {
        clientMutationId: mutationIdRef.current,
        source: navigator.onLine ? "ONLINE" : "OFFLINE",
        items: cart.map((item) => ({
          productId: item.id,
          storeProductId: item.storeProductId ?? undefined,
          quantity: item.quantity,
        })),
        payments: paymentRows,
          ...(paymentMethod === "CREDITO" || creditAmt > 0 ? { customerId: Number(creditCustomerId) } : {}),
          ...(discountAmt > 0 ? { discountAmount: discountAmt, discountAuthorizationId: discountAuthId } : {}),
      };
      if (!navigator.onLine) {
        try {
          await enqueueSale(salePayload);
          mutationIdRef.current = null;
          setCart([]); setPayAmounts({}); setTenderedCash(""); setDiscountInput(""); setDiscountAuthId(null);
          await refreshPendingCount();
          await Swal.fire({
            icon: "info",
            title: "Sin conexión",
            text: "La venta quedó guardada en este equipo y se sincronizará al volver internet.",
            confirmButtonText: "Aceptar",
          });
        } catch {
          await Swal.fire({
            icon: "error",
            title: "No se pudo guardar offline",
            text: "No se pudo guardar la venta en este equipo. Revisa el almacenamiento y vuelve a intentar el cobro.",
            confirmButtonText: "Aceptar",
          });
        }
        return;
      }
      try {
        const res = await fetch("/api/ventas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(salePayload),
        });
        const payload = await res.json().catch(() => ({}));
        if (!res.ok) {
          const code =
            payload && typeof payload === "object" && "code" in payload
              ? String((payload as Record<string, unknown>).code)
              : "";
          throw new Error(
            typeof payload.error === "string"
              ? payload.error
              : `Error al registrar venta${code ? ` (${code})` : ""}`,
          );
        }
        mutationIdRef.current = null;
        setCart([]); setPayAmounts({}); setTenderedCash(""); setDiscountInput(""); setDiscountAuthId(null);
        const saleId = Number(payload?.id);
        const hasSaleId = Number.isFinite(saleId);
        const serverTotal =
          typeof payload?.totalAmount === "string"
            ? Number(payload.totalAmount)
            : NaN;
        const r2 = await Swal.fire({
          title: "¡Pagado!",
          text: Number.isFinite(serverTotal)
            ? `Venta registrada. Total servidor: $${serverTotal.toLocaleString("es-CL")}`
            : "Venta registrada con éxito.",
          icon: "success",
          showCancelButton: true,
          confirmButtonText: hasSaleId ? "Imprimir ticket" : "OK",
          cancelButtonText: "Cerrar",
        });
        if (hasSaleId && r2.isConfirmed) {
          window.open(`/ticket/venta/${saleId}?autoprint=1`, "_blank", "noopener,noreferrer");
        }
        const cwRaw = (payload as Record<string, unknown> | null)?.creditWarning as Record<string, unknown> | null | undefined;
        if (cwRaw && typeof cwRaw === "object") {
          void Swal.fire({ title: "Aviso de credito", text: `Supera el limite configurado. Saldo proyectado: $${String(cwRaw.projectedBalance ?? "")}`, icon: "warning" });
        }
      } catch (err) {
        // Falla de red del fetch: guardar la venta localmente para sincronizar luego.
        if (err instanceof TypeError) {
          try {
            await enqueueSale({ ...salePayload, source: "OFFLINE" });
            mutationIdRef.current = null;
            setCart([]); setPayAmounts({}); setTenderedCash(""); setDiscountInput(""); setDiscountAuthId(null);
            await refreshPendingCount();
            await Swal.fire({
              title: "Sin conexión",
              text: "La venta quedó guardada en esta caja y se sincronizará cuando vuelva la conexión.",
              icon: "info",
            });
            return;
          } catch {
            // Si tampoco se pudo guardar localmente, sigue el error original.
          }
        }
        Swal.fire({
          title: "No se pudo registrar",
          text: err instanceof Error ? err.message : "Error de red o servidor",
          icon: "error",
        });
      }
    });
  };

  return (
    <div className="relative flex h-full min-h-0 gap-6">
      {posBlock.loading && (
        <div className="absolute inset-0 z-40 flex items-center justify-center rounded-xl bg-white/80 backdrop-blur-[2px]">
          <p className="text-sm font-medium text-slate-600">Verificando turno de caja…</p>
        </div>
      )}

      {posBlock.blocked && posBlock.reason && (
        <div className="absolute inset-0 z-50 flex items-center justify-center rounded-xl bg-slate-900/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-8 shadow-2xl border border-slate-200 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
              <Lock className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-bold text-slate-800">Punto de venta bloqueado</h2>
            {posBlock.reason === "no_context" ? (
              <p className="text-slate-600 text-sm leading-relaxed">
                Debes elegir <strong>sucursal</strong> y <strong>caja (terminal)</strong> antes de cobrar.
                Configuralo en Turnos y vuelve aquí.
              </p>
            ) : (
              <p className="text-slate-600 text-sm leading-relaxed">
                Antes de la primera venta debes <strong>abrir turno</strong> e ingresar el{" "}
                <strong>fondo de caja</strong> (apertura por denominaciones) en esa caja.
              </p>
            )}
            <Link
              href="/turnos"
              className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors"
            >
              <Store className="w-5 h-5" />
              Ir a Turnos / Caja
            </Link>
          </div>
        </div>
      )}

      <div
        className={`flex flex-1 min-h-0 flex-col bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden ${
          posBlock.blocked || posBlock.loading ? "pointer-events-none select-none opacity-50" : ""
        }`}
      >
        <div className="p-4 border-b border-slate-200">
          <div className="relative">
            <Search className="w-5 h-5 absolute left-3 top-3 text-slate-400" />
            <input 
              type="text" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Escanear código o buscar producto..." 
              className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 font-medium text-slate-700"
              autoFocus
            />
          </div>
        </div>
        
        <div className="flex-1 p-4 bg-slate-50/50 overflow-y-auto">
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredProducts.map((p) => (
              <div 
                key={p.id} 
                onClick={() => addToCart(p)}
                className="bg-white p-4 rounded-xl border border-slate-200 hover:border-blue-400 hover:shadow-md cursor-pointer transition-all active:scale-95 group flex flex-col items-center text-center"
              >
                <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mb-3 group-hover:bg-blue-100 transition-colors">
                  <span className="font-bold text-xl">{p.name.charAt(0).toUpperCase()}</span>
                </div>
                <h3 className="font-medium text-slate-800 line-clamp-2 text-sm h-10">{p.name}</h3>
                <p className="text-blue-600 font-bold mt-2">${effectivePrice(p).toLocaleString('es-CL')}</p>
                <p className="text-xs text-slate-400 mt-1">Stock: {effectiveStock(p)}</p>
              </div>
            ))}
            {filteredProducts.length === 0 && (
              <div className="col-span-full py-12 text-center text-slate-500">
                No se encontraron productos. 
              </div>
            )}
          </div>
        </div>
      </div>

      <div
        className={`w-[450px] flex flex-col min-h-0 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden ${
          posBlock.blocked || posBlock.loading ? "pointer-events-none select-none opacity-50" : ""
        }`}
      >
        <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShoppingCart className="w-5 h-5 text-blue-400" />
            <h2 className="font-semibold text-lg">Ticket de Venta</h2>
          </div>
          {cart.length > 0 && (
            <span className="bg-blue-600 text-xs px-2 py-1 rounded-full font-bold">{cart.length}</span>
          )}
          <button
            type="button"
            onClick={() => void syncQueuedSales()}
            disabled={syncing || pendingCount === 0}
            title="Sincronizar ventas guardadas"
            className="ml-2 bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs px-2 py-1 rounded-full font-bold"
          >
            {syncing ? "Sincronizando…" : `${pendingCount} pendientes`}
          </button>
        </div>
        
        {!isOnline && (
          <div className="px-4 py-2 bg-amber-100 text-amber-900 text-sm font-medium">
            Sin conexión: las ventas se guardarán localmente y se sincronizarán al volver la red.
            Pendientes por sincronizar: {pendingCount}
          </div>
        )}

        <div className="flex-1 p-4 bg-slate-50 overflow-y-auto space-y-3">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-3">
              <ShoppingCart className="w-12 h-12 opacity-20" />
              <p>El carrito está vacío</p>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.cartItemId} className="flex gap-3 bg-white p-3 rounded-lg border border-slate-200 shadow-sm animate-in slide-in-from-right-2">
                <div className="flex-1">
                  <p className="font-semibold text-slate-800 text-sm">{item.name}</p>
                  <p className="text-blue-600 font-bold text-sm">${effectivePrice(item).toLocaleString('es-CL')}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <p className="font-bold text-slate-800">${(effectivePrice(item) * item.quantity).toLocaleString('es-CL')}</p>
                  <div className="flex items-center gap-2 bg-slate-100 rounded-lg p-1">
                    <button onClick={() => updateQuantity(item.cartItemId, -1)} className="p-1 hover:bg-white rounded transition-colors text-slate-600">
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={item.quantity}
                      onChange={(e) => setQuantity(item.cartItemId, e.target.value)}
                      className="font-semibold text-sm w-16 text-center bg-transparent focus:outline-none"
                      aria-label="Cantidad"
                    />
                    <button onClick={() => updateQuantity(item.cartItemId, 1)} className="p-1 hover:bg-white rounded transition-colors text-slate-600">
                      <Plus className="w-3 h-3" />
                    </button>
                    <button onClick={() => removeItem(item.cartItemId)} className="p-1 hover:bg-red-100 hover:text-red-500 rounded transition-colors text-slate-400 ml-1">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-4 bg-white border-t border-slate-200 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] z-10">
          <div className="flex justify-between items-center mb-4">
            <span className="text-slate-500 font-semibold text-lg">Total a Pagar</span>
            <span className="text-4xl font-bold text-blue-600 tracking-tight">${total.toLocaleString('es-CL')}</span>
          </div>

                  <div className="space-y-2 mb-3">
          <div className="grid grid-cols-4 gap-2">
            {(["EFECTIVO", "TARJETA", "TRANSFERENCIA", "CREDITO"] as const).map((m) => (
              <label key={m} className="text-[11px] font-medium text-slate-600">
                {m}
                <input type="number" min="0" step="any" value={payAmounts[m] ?? ""} onChange={(e) => setPayAmounts({ ...payAmounts, [m]: e.target.value })} placeholder="0" className="mt-1 w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm" />
              </label>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] font-medium text-slate-600">
              Monto recibido (efectivo)
              <input type="number" min="0" step="any" value={tenderedCash} onChange={(e) => setTenderedCash(e.target.value)} placeholder="Para vuelto" className="mt-1 w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm" />
            </label>
            <label className="text-[11px] font-medium text-slate-600">
              Cliente (credito)
              <select value={creditCustomerId} onChange={(e) => setCreditCustomerId(e.target.value)} className="mt-1 w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm bg-white">
                <option value="">Sin cliente</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}{c.rut ? ` (${c.rut})` : ""}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex items-end gap-2">
            <label className="text-[11px] font-medium text-slate-600 flex-1">
              Descuento ($)
              <input type="number" min="0" step="any" value={discountInput} onChange={(e) => { setDiscountInput(e.target.value); setDiscountAuthId(null); }} placeholder="0" className="mt-1 w-full px-2 py-1.5 border border-slate-300 rounded-lg text-sm" />
            </label>
            <button type="button" onClick={() => setDiscountPromptOpen(true)} className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-semibold hover:bg-amber-200">
              {discountAuthId != null ? "Descuento autorizado" : "Autorizar descuento"}
            </button>
          </div>
          {vueltoEstimate > 0 && (
            <p className="text-sm text-emerald-700 font-medium">Vuelto estimado: ${vueltoEstimate.toLocaleString("es-CL")}</p>
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={saveHeldTicket} disabled={cart.length === 0} className="px-3 py-1.5 rounded-lg bg-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-300 disabled:opacity-40">
              Guardar ticket en espera
            </button>
            {heldTickets.length > 0 && <span className="text-xs text-slate-500">{heldTickets.length} en espera</span>}
          </div>
          {heldTickets.length > 0 && (
            <div className="space-y-1">
              {heldTickets.map((h) => (
                <div key={h.id} className="flex items-center justify-between bg-slate-100 rounded-lg px-2 py-1 text-xs">
                  <span>{h.label} - {h.cart.length} items</span>
                  <span className="flex gap-1">
                    <button type="button" onClick={() => resumeHeldTicket(h.id)} className="px-2 py-1 rounded bg-blue-600 text-white font-semibold">Reanudar</button>
                    <button type="button" onClick={() => removeHeldTicket(h.id)} className="px-2 py-1 rounded bg-white border border-slate-300 font-semibold">Quitar</button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
<div className="grid grid-cols-3 gap-3">
            <button
              disabled={cart.length === 0}
              onClick={() => procesarPago('EFECTIVO')}
              className="flex items-center justify-center gap-2 py-4 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Banknote className="w-6 h-6" />
              EFECTIVO
            </button>
            <button
              disabled={cart.length === 0}
              onClick={() => procesarPago('TARJETA')}
              className="flex items-center justify-center gap-2 py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-colors shadow-sm shadow-blue-500/30 disabled:opacity-50 border disabled:cursor-not-allowed"
            >
              <CreditCard className="w-6 h-6" />
              TARJETA
            </button>
            <button
              disabled={cart.length === 0}
              onClick={() => procesarPago('TRANSFERENCIA')}
              className="flex items-center justify-center gap-2 py-4 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl transition-colors shadow-sm shadow-violet-500/30 disabled:opacity-50 border disabled:cursor-not-allowed"
            >
              <Landmark className="w-6 h-6" />
              TRANSF.
            </button>
          <button
            type="button"
            onClick={() => procesarPago('CREDITO')}
            disabled={cart.length === 0}
            className="flex flex-col items-center justify-center gap-1 px-3 py-3 rounded-xl bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-40 font-semibold"
          >
            <CreditCard className="w-5 h-5" />
            CREDITO
          </button>
          </div>
        </div>
      </div>
      <PermissionPrompt
        open={discountPromptOpen}
        requiredPermission="descuento_aplicar"
        context={{ origen: "descuento_pos" }}
        onClose={() => setDiscountPromptOpen(false)}
        onApproved={(id) => { setDiscountAuthId(id); setDiscountPromptOpen(false); }}
      />
    </div>
  );
}
