"use client";
import { enqueueSale, syncQueuedSalesNow } from "@/lib/offline-queue";

import { useMemo, useState, useEffect } from "react";
import { Plus, Search, Edit2, Trash2, Users, Receipt, X, AlertTriangle } from "lucide-react";

type FiscalProfile = {
  rut: string | null;
  legalName: string | null;
  businessSector: string | null;
  address: string | null;
  commune: string | null;
  city: string | null;
  email: string | null;
};

type Customer = {
  id: number;
  rut: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  credit: string;
  balance?: string;
  creditLimit: string | null;
  fiscalProfile?: FiscalProfile | null;
};

type LedgerEntry = {
  id: number;
  type: string;
  amount: string;
  balanceAfter: string;
  createdAt: string;
  notes: string | null;
  sale: { id: number; folio: number | null; totalAmount: string; status: string } | null;
};

type CustomerDetail = Customer & { creditEntries?: LedgerEntry[] };

export default function ClientesPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  // Estados Formulario Modal
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const emptyForm = useMemo(() => ({
      name: "",
      rut: "",
      phone: "",
      email: "",
      creditLimit: "",
      fiscalRut: "",
      fiscalLegalName: "",
      fiscalBusinessSector: "",
      fiscalAddress: "",
      fiscalCommune: "",
      fiscalCity: "",
      fiscalEmail: "",
    }), []);
  const [formData, setFormData] = useState(emptyForm);
  const [detailCustomer, setDetailCustomer] = useState<CustomerDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [abonoAmount, setAbonoAmount] = useState("");
  const [abonoSaleId, setAbonoSaleId] = useState("general");
  const [abonoNotes, setAbonoNotes] = useState("");
  const [abonoSaving, setAbonoSaving] = useState(false);

  // Confirmación de eliminación
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchCustomers = async () => {
    try {
      const res = await fetch("/api/clientes");
      if (!res.ok) throw new Error("Error al cargar clientes");
      const data = await res.json();
      setCustomers(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const filteredCustomers = useMemo(() => {
    if (!searchQuery.trim()) return customers;
    const q = searchQuery.toLowerCase();
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || (c.rut ?? "").toLowerCase().includes(q)
    );
  }, [customers, searchQuery]);

  const openCreate = () => {
    setEditingCustomer(null);
    setFormData(emptyForm);
    setFormError("");
    setShowModal(true);
  };

  const openEdit = (customer: Customer) => {
    setEditingCustomer(customer);
    setFormData({
      name: customer.name,
      rut: customer.rut ?? "",
      phone: customer.phone ?? "",
      email: customer.email ?? "",
      creditLimit: customer.creditLimit ?? "",
      fiscalRut: customer.fiscalProfile?.rut ?? "",
      fiscalLegalName: customer.fiscalProfile?.legalName ?? "",
      fiscalBusinessSector: customer.fiscalProfile?.businessSector ?? "",
      fiscalAddress: customer.fiscalProfile?.address ?? "",
      fiscalCommune: customer.fiscalProfile?.commune ?? "",
      fiscalCity: customer.fiscalProfile?.city ?? "",
      fiscalEmail: customer.fiscalProfile?.email ?? "",
    });
    setFormError("");
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingCustomer(null);
    setFormData(emptyForm);
    setFormError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setFormError("");

      const fiscalProfile = {
        rut: formData.fiscalRut.trim() || null,
        legalName: formData.fiscalLegalName.trim() || null,
        businessSector: formData.fiscalBusinessSector.trim() || null,
        address: formData.fiscalAddress.trim() || null,
        commune: formData.fiscalCommune.trim() || null,
        city: formData.fiscalCity.trim() || null,
        email: formData.fiscalEmail.trim() || null,
      };
      const hasFiscal = Object.values(fiscalProfile).some(Boolean);
      const payload = {
        name: formData.name,
        rut: formData.rut.trim() || null,
        email: formData.email.trim() || null,
        phone: formData.phone.trim() || null,
        creditLimit: formData.creditLimit.trim() === "" ? null : Number(formData.creditLimit),
        ...(hasFiscal ? { fiscalProfile } : {}),
      };
      const url = editingCustomer ? `/api/clientes/${editingCustomer.id}` : "/api/clientes";
      const method = editingCustomer ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setFormError(err.error ?? "Error al guardar el cliente");
        return;
      }

      closeModal();
      fetchCustomers();
    } catch (error) {
      console.error(error);
      setFormError("Error de conexión con el servidor");
    } finally {
      setSaving(false);
    }
  };

  // Estado de cuenta: trae el detalle con entradas del libro de crédito.
  const openDetail = async (customer: Customer) => {
    setDetailCustomer(customer);
    setDetailLoading(true);
    setAbonoAmount("");
    setAbonoSaleId("general");
    setAbonoNotes("");
    try {
      const res = await fetch(`/api/clientes/${customer.id}`);
      if (!res.ok) throw new Error("Error al cargar el estado de cuenta");
      const data = (await res.json()) as CustomerDetail;
      setDetailCustomer(data);
    } catch (error) {
      console.error(error);
    } finally {
      setDetailLoading(false);
    }
  };

  // Abono: a un ticket específico (appliedSaleId) o general (applyToAll).
    useEffect(() => {
    const run = () => {
      void syncQueuedSalesNow()
        .then((n) => {
          if (n > 0) fetchCustomers();
        })
        .catch(() => undefined);
    };
    run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, [fetchCustomers]);

  const submitAbono = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailCustomer) return;
    const amount = Number(abonoAmount.replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) {
      setFormError("Ingresa un monto de abono válido mayor que cero.");
      return;
    }
    setAbonoSaving(true);
    setFormError("");
    const clientMutationId =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    try {
      const body: Record<string, unknown> = {
        clientMutationId,
        amount,
        notes: abonoNotes.trim() || undefined,
      };
      if (abonoSaleId === "general") {
        body.applyToAll = true;
      } else {
        body.appliedSaleId = Number(abonoSaleId);
      }
            if (!navigator.onLine) {
        await enqueueSale({ ...body, clientMutationId, __endpoint: "abono", __customerId: detailCustomer.id }).catch(() => undefined);
        setAbonoAmount("");
        setFormError("Sin conexión: el abono quedó guardado para sincronizar.");
        return;
      }
      const res = await fetch(`/api/clientes/${detailCustomer.id}/abonos`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "No se pudo registrar el abono");
      }
      await openDetail(detailCustomer);
      fetchCustomers();
    } catch (error) {
      if (error instanceof TypeError) {
        const retryPayload: Record<string, unknown> = { amount, clientMutationId, notes: abonoNotes.trim() || undefined };
        if (abonoSaleId === "general") retryPayload.applyToAll = true;
        else retryPayload.appliedSaleId = Number(abonoSaleId);
        await enqueueSale({ ...retryPayload, __endpoint: "abono", __customerId: detailCustomer.id }).catch(() => undefined);
        setAbonoAmount("");
        setFormError("Sin conexión: el abono quedó guardado para sincronizar.");
      } else {
        setFormError(error instanceof Error ? error.message : "No se pudo registrar el abono");
      }
    } finally {
      setAbonoSaving(false);
    }
  };

    const printAbono = async (entryId: number) => {
    try {
      const res = await fetch("/api/impresion/abono", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entryId }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) throw new Error(typeof data.error === "string" ? data.error : "No se pudo enviar el recibo a imprimir");
      setFormError(typeof data.message === "string" ? data.message : "Recibo enviado a imprimir.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "No se pudo imprimir el recibo");
    }
  };

const handleDelete = async (id: number) => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/clientes/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Error al eliminar");
      setDeletingId(null);
      fetchCustomers();
    } catch (error) {
      console.error(error);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col h-full space-y-6">
      <div className="flex justify-between items-center bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3 text-slate-800">
            <Users className="w-6 h-6 text-blue-500" /> 
            Directorio de Clientes
          </h1>
          <p className="text-slate-500 mt-1">Administra la base de clientes y sus líneas de crédito.</p>
        </div>
        
        <button 
          onClick={openCreate}
          className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg flex items-center gap-2 font-medium transition-all shadow-sm shadow-blue-500/30"
        >
          <Plus className="w-5 h-5" />
          Nuevo Cliente
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex-1 flex flex-col">
        <div className="p-4 border-b border-slate-200 bg-slate-50/50">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por nombre o RUT..." 
              className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-sm border-b border-slate-200">
                <th className="p-4 font-medium">RUT</th>
                <th className="p-4 font-medium">Nombre</th>
                <th className="p-4 font-medium">Teléfono</th>
                <th className="p-4 font-medium">Saldo por cobrar</th>
                <th className="p-4 font-medium">Límite de crédito</th>
                <th className="p-4 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">Cargando clientes...</td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    {searchQuery ? "No se encontraron clientes con ese criterio." : "No hay clientes registrados."}
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4 text-slate-500 font-mono text-sm">{customer.rut || "N/A"}</td>
                    <td className="p-4 font-medium text-slate-800 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-slate-500 text-xs font-bold">
                        {customer.name.charAt(0).toUpperCase()}
                      </div>
                      {customer.name}
                    </td>
                    <td className="p-4 text-slate-600">{customer.phone || "-"}</td>
                    <td className={Number(customer.balance ?? customer.credit) > 0 ? "p-4 font-semibold text-amber-600" : "p-4 font-semibold text-emerald-600"}>${Number(customer.balance ?? customer.credit).toLocaleString("es-CL")}</td>
                    <td className="p-4 text-slate-500">{customer.creditLimit != null ? `$${Number(customer.creditLimit).toLocaleString("es-CL")}` : "Sin límite"}</td>
                    <td className="p-4 text-right">
                      <button onClick={() => void openDetail(customer)} className="p-2 text-slate-400 hover:text-green-600 transition-colors" title="Ver estado de cuenta">
                        <Receipt className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEdit(customer)}
                        className="p-2 text-slate-400 hover:text-blue-600 transition-colors"
                        title="Editar cliente"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeletingId(customer.id)}
                        className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                        title="Eliminar cliente"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="p-6 border-b border-slate-200 flex justify-between items-center">
              <h2 className="text-xl font-bold text-slate-800">
                {editingCustomer ? "Editar Cliente" : "Agregar Cliente"}
              </h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
                  {formError}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">RUT</label>
                <input
                  type="text"
                  value={formData.rut}
                  onChange={(e) => setFormData({ ...formData, rut: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="12.345.678-9"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nombre Completo *</label>
                <input
                  required
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Ej. Juan Pérez"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Teléfono</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="+569..."
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Correo</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    placeholder="correo@ejemplo.cl"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Límite de crédito</label>
                <input
                  type="number"
                  value={formData.creditLimit}
                  onChange={(e) => setFormData({ ...formData, creditLimit: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  step="1"
                  min="0"
                  placeholder="Vacío = sin límite (solo avisa si se supera)"
                />
                <p className="text-xs text-slate-400 mt-1">El saldo por cobrar no se edita aquí: se mueve con las ventas a crédito y los abonos.</p>
              </div>
              <div className="border-t border-slate-200 pt-4 space-y-3">
                <p className="text-sm font-semibold text-slate-700">Datos fiscales opcionales (para facturar)</p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">RUT fiscal</label>
                    <input type="text" value={formData.fiscalRut} onChange={(e) => setFormData({ ...formData, fiscalRut: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="76.123.456-7" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Razón social</label>
                    <input type="text" value={formData.fiscalLegalName} onChange={(e) => setFormData({ ...formData, fiscalLegalName: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Giro</label>
                  <input type="text" value={formData.fiscalBusinessSector} onChange={(e) => setFormData({ ...formData, fiscalBusinessSector: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Dirección</label>
                  <input type="text" value={formData.fiscalAddress} onChange={(e) => setFormData({ ...formData, fiscalAddress: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Comuna</label>
                    <input type="text" value={formData.fiscalCommune} onChange={(e) => setFormData({ ...formData, fiscalCommune: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Ciudad</label>
                    <input type="text" value={formData.fiscalCity} onChange={(e) => setFormData({ ...formData, fiscalCity: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Correo fiscal</label>
                  <input type="email" value={formData.fiscalEmail} onChange={(e) => setFormData({ ...formData, fiscalEmail: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                </div>
              </div>
              <div className="pt-4 flex gap-3 justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={closeModal}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 font-medium rounded-lg disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg disabled:opacity-50 flex items-center gap-2"
                >
                  {saving && (
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                  )}
                  {saving ? "Guardando..." : editingCustomer ? "Actualizar" : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailCustomer !== null && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden my-8">
            <div className="p-6 border-b border-slate-200 flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-800">Estado de cuenta</h3>
                <p className="text-sm text-slate-500">
                  {detailCustomer.name}
                  {detailCustomer.rut ? ` · RUT ${detailCustomer.rut}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDetailCustomer(null);
                  setDetailLoading(false);
                }}
                className="p-2 text-slate-400 hover:text-slate-700 transition-colors"
                title="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div className="bg-slate-50 rounded-lg p-4">
                  <p className="text-slate-500">Saldo por cobrar</p>
                  <p className="text-lg font-bold text-slate-800">
                    ${Number(detailCustomer.balance ?? detailCustomer.credit ?? 0).toLocaleString("es-CL")}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4">
                  <p className="text-slate-500">Límite de crédito</p>
                  <p className="text-lg font-bold text-slate-800">
                    {detailCustomer.creditLimit != null
                      ? `$${Number(detailCustomer.creditLimit).toLocaleString("es-CL")}`
                      : "Sin límite"}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-lg p-4">
                  <p className="text-slate-500">Contacto</p>
                  <p className="font-semibold text-slate-800 break-words">
                    {detailCustomer.email || detailCustomer.phone || "-"}
                  </p>
                </div>
              </div>

              {detailLoading ? (
                <p className="text-slate-500 text-sm">Cargando movimientos...</p>
              ) : !detailCustomer.creditEntries || detailCustomer.creditEntries.length === 0 ? (
                <p className="text-slate-500 text-sm">Este cliente no tiene movimientos de crédito.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {detailCustomer.creditEntries.map((entry) => {
                    const amount = Number(entry.amount);
                    return (
                      <div key={entry.id} className="p-4 flex items-start justify-between gap-4">
                        <div>
                          <p className="font-medium text-slate-800 text-sm">
                            {entry.type}
                            {entry.sale ? ` · Ticket ${entry.sale.folio ?? entry.sale.id}` : ""}
                          </p>
                          <p className="text-xs text-slate-500">
                            {new Date(entry.createdAt).toLocaleString("es-CL")}
                            {entry.notes ? ` · ${entry.notes}` : ""}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className={`font-bold ${amount > 0 ? "text-amber-600" : "text-emerald-600"}`}>
                            {amount > 0 ? "+" : "−"}$
                            {Math.abs(amount).toLocaleString("es-CL")}
                          </p>
                          <p className="text-xs text-slate-500">
                            Saldo ${Number(entry.balanceAfter).toLocaleString("es-CL")}
                          </p>
{entry.type === "ABONO" && (
  <button type="button" onClick={() => void printAbono(entry.id)} className="mt-1 text-xs px-2 py-1 rounded-md border border-slate-200 hover:bg-slate-50 text-slate-700">
    Imprimir recibo
  </button>
)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <form onSubmit={submitAbono} className="border-t border-slate-200 pt-4 space-y-4">
                <h4 className="font-bold text-slate-800">Registrar abono</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Monto del abono *</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={abonoAmount}
                      onChange={(e) => setAbonoAmount(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      placeholder="0"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500 mb-1">Aplicar a</label>
                    <select
                      value={abonoSaleId}
                      onChange={(e) => setAbonoSaleId(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                    >
                      <option value="general">Todas las ventas pendientes (general)</option>
                      {(detailCustomer.creditEntries ?? [])
                        .filter((entry) => entry.type === "CARGO" && entry.sale)
                        .map((entry) => (
                          <option key={entry.id} value={entry.sale!.id}>
                            Ticket {entry.sale!.folio ?? entry.sale!.id} — $
                            {Number(entry.sale!.totalAmount).toLocaleString("es-CL")}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">Nota (opcional)</label>
                  <input
                    type="text"
                    value={abonoNotes}
                    onChange={(e) => setAbonoNotes(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="Ej.: Pago en efectivo"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDetailCustomer(null);
                      setDetailLoading(false);
                    }}
                    className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cerrar
                  </button>
                  <button
                    type="submit"
                    disabled={abonoSaving}
                    className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {abonoSaving ? "Registrando..." : "Registrar abono"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {deletingId !== null && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-6 h-6 flex-shrink-0" />
              <h3 className="text-lg font-bold text-slate-800">Eliminar Cliente</h3>
            </div>
            <p className="text-slate-500 text-sm">
              ¿Estás seguro de que deseas eliminar este cliente? Esta acción no se puede deshacer.
            </p>
            <div className="flex gap-3 justify-end pt-2">
              <button
                onClick={() => setDeletingId(null)}
                disabled={deleting}
                className="px-4 py-2 text-slate-600 hover:bg-slate-100 font-medium rounded-lg disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleDelete(deletingId)}
                disabled={deleting}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-medium rounded-lg disabled:opacity-50 flex items-center gap-2"
              >
                {deleting && (
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                )}
                {deleting ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
