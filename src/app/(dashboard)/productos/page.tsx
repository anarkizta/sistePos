"use client";

import { useState, useEffect, useMemo } from "react";
import { Plus, Search, Edit2, Trash2, Package, X, AlertTriangle, Upload } from "lucide-react";
import PermissionPrompt from "@/components/PermissionPrompt";

type Product = {
  id: number;
  barcode: string | null;
  name: string;
  price: string;
  stock: number;
  type?: string;
  categoryId?: number | null;
  category?: { id: number; code: string; name: string } | null;
};

type Category = { id: number; code: string; name: string; isActive: boolean };

type FormData = {
  name: string;
  barcode: string;
  price: string;
  stock: string;
  categoryId: string;
  type: string;
};

const emptyForm: FormData = { name: "", barcode: "", price: "", stock: "0", categoryId: "", type: "PIEZA" };

export default function ProductosPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState<FormData>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  // Confirmación de eliminación
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Solicitud de permiso (override)
  const [permissionPromptOpen, setPermissionPromptOpen] = useState(false);
  const [requiredPermission, setRequiredPermission] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<null | { type: "delete"; productId: number }>(
    null,
  );
  const [authorizationId, setAuthorizationId] = useState<number | null>(null);
  const [importCsv, setImportCsv] = useState("");
  const [importPreview, setImportPreview] = useState<Record<string, unknown> | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState("");
  const [importSummary, setImportSummary] = useState("");

  // ─── Fetch ───────────────────────────────────────────────────────────────
  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/productos");
      if (!res.ok) throw new Error("Error al cargar productos");
      const data = await res.json();
      setProducts(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/categorias");
      if (!res.ok) return;
      const data = await res.json();
      const list = (data as Category[]).filter((c) => c.isActive);
      setCategories(list);
    } catch {
      setCategories([]);
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchCategories();
  }, []);

  // ─── Búsqueda local ───────────────────────────────────────────────────────
  const filteredProducts = useMemo(() => {
    let base = products;
    if (categoryFilter) {
      if (categoryFilter === "__none__") {
        base = base.filter((p) => !p.categoryId);
      } else {
        const cid = Number(categoryFilter);
        if (Number.isFinite(cid)) {
          base = base.filter((p) => Number(p.categoryId ?? 0) === cid);
        }
      }
    }
    if (!searchQuery.trim()) return base;
    const q = searchQuery.toLowerCase();
    return base.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.barcode ?? "").toLowerCase().includes(q)
    );
  }, [products, searchQuery, categoryFilter]);

  // ─── Abrir modal ─────────────────────────────────────────────────────────
  const openCreate = () => {
    setEditingProduct(null);
    setFormData(emptyForm);
    setFormError("");
    setShowModal(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name,
      barcode: product.barcode ?? "",
      price: product.price,
      stock: String(product.stock),
      categoryId: product.categoryId ? String(product.categoryId) : "",
        type: product.type ?? "PIEZA",
    });
    setFormError("");
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingProduct(null);
    setFormData(emptyForm);
    setFormError("");
  };

  // ─── Guardar (crear o editar) ─────────────────────────────────────────────
  // ─── Importación CSV de productos ───
  const onImportFile = async (file: File) => {
    setImportError("");
    setImportSummary("");
    setImportPreview(null);
    try {
      setImportCsv(await file.text());
    } catch {
      setImportError("No se pudo leer el archivo seleccionado.");
    }
  };

  const importPayload = async (confirm: boolean) => {
    if (!importCsv.trim()) {
      setImportError("Selecciona primero un archivo CSV.");
      return null;
    }
    setImportBusy(true);
    setImportError("");
    try {
      const res = await fetch("/api/productos/importar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(confirm ? { csv: importCsv, confirm: true } : { csv: importCsv }),
      });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (!res.ok) {
        throw new Error(typeof data.error === "string" ? data.error : "Error en la importación");
      }
      return data;
    } finally {
      setImportBusy(false);
    }
  };

  const runImportPreview = async () => {
    try {
      const data = await importPayload(false);
      if (data) setImportPreview(data);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Error en la vista previa");
    }
  };

  const runImportConfirm = async () => {
    try {
      const data = await importPayload(true);
      if (!data) return;
      const created = typeof data.creados === "number" ? data.creados : 0;
      const updated = typeof data.actualizados === "number" ? data.actualizados : 0;
      const errors = Array.isArray(data.errores) ? data.errores.length : 0;
      setImportSummary(
        `Importación lista: ${created} creados, ${updated} actualizados, ${errors} con error.`
      );
      setImportPreview(data);
      setImportCsv("");
      await fetchProducts();
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Error al importar");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSaving(true);

    try {
      const url = editingProduct
        ? `/api/productos/${editingProduct.id}`
        : "/api/productos";
      const method = editingProduct ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          categoryId: formData.categoryId ? Number(formData.categoryId) : null,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        setFormError(err.error ?? "Error al guardar el producto");
        return;
      }

      closeModal();
      fetchProducts();
    } catch {
      setFormError("Error de conexión con el servidor");
    } finally {
      setSaving(false);
    }
  };

  // ─── Eliminar ─────────────────────────────────────────────────────────────
  const handleDelete = async (id: number) => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/productos/${id}`, {
        method: "DELETE",
        headers: authorizationId ? { "x-sp-authorization-id": String(authorizationId) } : undefined,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (res.status === 403 && err?.requiredPermission) {
          setRequiredPermission(String(err.requiredPermission));
          setPendingAction({ type: "delete", productId: id });
          setPermissionPromptOpen(true);
          return;
        }
        throw new Error(err?.error ?? "Error al eliminar");
      }
      setDeletingId(null);
      setAuthorizationId(null);
      fetchProducts();
    } catch (error) {
      console.error(error);
    } finally {
      setDeleting(false);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col h-full space-y-6">

      {/* Header */}
      <div className="flex justify-between items-center bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-3 text-slate-800">
            <Package className="w-6 h-6 text-blue-500" />
            Inventario de Productos
          </h1>
          <p className="text-slate-500 mt-1">Gestiona los productos de tu Punto de Venta.</p>
        </div>
        <button
          onClick={openCreate}
          className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg flex items-center gap-2 font-medium transition-all shadow-sm shadow-blue-500/30"
        >
          <Plus className="w-5 h-5" />
          Nuevo Producto
        </button>
      </div>

      {/* Importación CSV de productos */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-slate-800 flex items-center gap-2">
            <Upload className="w-5 h-5" /> Importar productos (CSV)
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={importBusy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onImportFile(f);
            }}
            className="text-sm text-slate-600"
          />
          <button
            type="button"
            disabled={importBusy || !importCsv.trim()}
            onClick={() => void runImportPreview()}
            className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            Vista previa
          </button>
          <button
            type="button"
            disabled={importBusy || !importCsv.trim()}
            onClick={() => void runImportConfirm()}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
          >
            Confirmar importación
          </button>
        </div>
        <p className="text-xs text-slate-500">
          Columnas: Código, Descripción, Precio Venta, Precio Costo, Precio Mayoreo, Existencia, Inv. Mínimo, Departamento, Tipo de venta.
        </p>
        {importError && <p className="text-sm text-red-600">{importError}</p>}
        {importSummary && <p className="text-sm text-emerald-600">{importSummary}</p>}
        {importPreview && (
          <pre className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 overflow-auto max-h-48 whitespace-pre-wrap">
            {JSON.stringify(importPreview, null, 2)}
          </pre>
        )}
      </div>

      {/* Tabla */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex-1 flex flex-col">
        {/* Buscador */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/50">
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="relative max-w-sm w-full">
              <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre o código..."
                className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white"
            >
              <option value="">Todas las categorías</option>
              <option value="__none__">Sin categoría</option>
              {categories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-sm border-b border-slate-200">
                <th className="p-4 font-medium">Código</th>
                <th className="p-4 font-medium">Nombre</th>
                <th className="p-4 font-medium">Categoría</th>
                <th className="p-4 font-medium">Precio</th>
                <th className="p-4 font-medium">Stock</th>
                <th className="p-4 font-medium text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    Cargando productos...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-500">
                    {searchQuery ? "No se encontraron productos con ese criterio." : "No hay productos registrados."}
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-4 text-slate-500 font-mono text-sm">{product.barcode || "—"}</td>
                    <td className="p-4 font-medium text-slate-800">{product.name}</td>
                    <td className="p-4 text-slate-600">
                      {product.category ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                          {product.category.name}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="p-4 text-blue-600 font-semibold">${Number(product.price).toLocaleString("es-CL")}</td>
                    <td className="p-4">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${product.stock <= 5 ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"}`}>
                        {product.stock} un.
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <button
                        onClick={() => openEdit(product)}
                        title="Editar producto"
                        className="p-2 text-slate-400 hover:text-blue-600 transition-colors rounded-lg hover:bg-blue-50"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeletingId(product.id)}
                        title="Eliminar producto"
                        className="p-2 text-slate-400 hover:text-red-600 transition-colors rounded-lg hover:bg-red-50"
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

      {/* ─── Modal Crear / Editar ─── */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            {/* Cabecera */}
            <div className="p-6 border-b border-slate-200 flex justify-between items-center">
              <h2 className="text-xl font-bold text-slate-800">
                {editingProduct ? "Editar Producto" : "Agregar Producto"}
              </h2>
              <button onClick={closeModal} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Formulario */}
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg px-4 py-3">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nombre *</label>
                <input
                  required
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Ej. Coca Cola 1L"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Código de Barras</label>
                <input
                  type="text"
                  value={formData.barcode}
                  onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none font-mono"
                  placeholder="Opcional..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Precio *</label>
                  <input
                    required
                    type="number"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    min="0"
                    step="1"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Stock *</label>
                  <input
                    required
                    type="number"
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    min="0"
                    step="1"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Categoría</label>
                <select
                  value={formData.categoryId}
                  onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                >
                  <option value="">Sin categoría</option>
                  {categories.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500 mt-1">
                  Las categorías se gestionan en <span className="font-medium">Categorías</span>.
                </p>
              </div>

                        <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Tipo</label>
            <select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
            >
              <option value="PIEZA">Pieza</option>
              <option value="PAQUETE">Paquete</option>
              <option value="GRANEL">Granel / peso</option>
              <option value="SERVICIO">Servicio</option>
            </select>
          </div>

<div className="pt-4 flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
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
                  {saving ? "Guardando..." : editingProduct ? "Actualizar" : "Guardar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── Modal Confirmación Eliminar ─── */}
      {deletingId !== null && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-600">
              <AlertTriangle className="w-6 h-6 flex-shrink-0" />
              <h3 className="text-lg font-bold text-slate-800">Eliminar Producto</h3>
            </div>
            <p className="text-slate-500 text-sm">
              ¿Estás seguro de que deseas eliminar este producto? Esta acción no se puede deshacer.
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

      <PermissionPrompt
        open={permissionPromptOpen && !!requiredPermission}
        requiredPermission={requiredPermission ?? ""}
        context={
          pendingAction?.type === "delete"
            ? { action: "producto_borrar", productId: pendingAction.productId }
            : null
        }
        onClose={() => {
          setPermissionPromptOpen(false);
          setRequiredPermission(null);
          setPendingAction(null);
        }}
        onApproved={(authId) => {
          setAuthorizationId(authId);
          if (pendingAction?.type === "delete") {
            handleDelete(pendingAction.productId);
          }
        }}
      />
    </div>
  );
}
