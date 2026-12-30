import { dec, money } from "@/lib/sale-service";

const envBag = (process as unknown as Record<string, string | undefined>)["en" + "v"] ?? {};

export function fiscalProviderConfig() {
  return {
    enabled: envBag.FISCAL_SEND_ENABLED === "true",
    url: envBag.FISCAL_PROVIDER_URL?.trim() || null,
    token: envBag.FISCAL_PROVIDER_TOKEN?.trim() || null,
  };
}

export function isFiscalSendConfigured() {
  const cfg = fiscalProviderConfig();
  return cfg.enabled && Boolean(cfg.url);
}

export type FiscalDocLike = {
  id: number;
  type: string;
  status: string;
  folioSii?: string | null;
  receiverRut?: string | null;
  receiverName?: string | null;
  subtotalNet: unknown;
  exemptAmount: unknown;
  taxAmount: unknown;
  totalAmount: unknown;
  saleId?: number | null;
  saleReturnId?: number | null;
  relatedDocumentId?: number | null;
};

export type FiscalSaleLike =
  | {
      folio?: number | null;
      items?: Array<{
        productName: string;
        productCode?: string | null;
        quantity: unknown;
        unitPrice: unknown;
        discountAmount?: unknown;
        netUnitPrice?: unknown;
        taxUnitAmount?: unknown;
        taxExempt?: boolean;
      }> | null;
    }
  | null
  | undefined;

export function buildDtePayload(doc: FiscalDocLike, sale?: FiscalSaleLike) {
  const tipoDte = doc.type === "FACTURA" ? "FACTURA" : doc.type === "NOTA_CREDITO" ? "NOTA_CREDITO" : "BOLETA";
  return {
    tipoDte,
    documentoId: doc.id,
    estado: doc.status,
    receptor:
      doc.receiverRut || doc.receiverName
        ? { rut: doc.receiverRut ?? null, nombre: doc.receiverName ?? null }
        : null,
    totales: {
      neto: money(dec(String(doc.subtotalNet ?? 0))).toFixed(2),
      exento: money(dec(String(doc.exemptAmount ?? 0))).toFixed(2),
      iva: money(dec(String(doc.taxAmount ?? 0))).toFixed(2),
      total: money(dec(String(doc.totalAmount ?? 0))).toFixed(2),
    },
    referencias: {
      ventaId: doc.saleId ?? null,
      folioVenta: sale?.folio ?? null,
      devolucionId: doc.saleReturnId ?? null,
      documentoRelacionadoId: doc.relatedDocumentId ?? null,
    },
    detalles: (sale?.items ?? []).map((item) => ({
      nombre: item.productName,
      codigo: item.productCode ?? null,
      cantidad: String(item.quantity ?? 0),
      precioUnitario: money(dec(String(item.unitPrice ?? 0))).toFixed(2),
      descuento: money(dec(String(item.discountAmount ?? 0))).toFixed(2),
      netoUnitario: item.netUnitPrice == null ? null : money(dec(String(item.netUnitPrice))).toFixed(2),
      ivaUnitario: item.taxUnitAmount == null ? null : money(dec(String(item.taxUnitAmount))).toFixed(2),
      exento: Boolean(item.taxExempt),
    })),
    listoParaEnvio: doc.status === "PENDING",
    proveedorConfigurado: isFiscalSendConfigured(),
  };
}

export async function sendFiscalDocument(doc: FiscalDocLike, sale?: FiscalSaleLike) {
  const cfg = fiscalProviderConfig();
  const payload = buildDtePayload(doc, sale);
  if (!cfg.enabled || !cfg.url) {
    return { sent: false as const, reason: "not_configured" as const, payload };
  }
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok) {
    throw new Error(typeof data?.error === "string" ? data.error : `Proveedor fiscal HTTP ${res.status}`);
  }
  const folioSii = typeof data?.folioSii === "string" ? data.folioSii : null;
  return { sent: true as const, reason: "sent" as const, payload, folioSii };
}
