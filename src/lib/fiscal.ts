import { Prisma } from "@prisma/client";
import { dec, money } from "@/lib/sale-service";

export type FiscalProfileLike =
  | {
      rut?: string | null;
      legalName?: string | null;
      address?: string | null;
      commune?: string | null;
      city?: string | null;
    }
  | null
  | undefined;

/** La factura solo se prepara cuando el receptor fiscal está completo. */
export function fiscalProfileComplete(profile: FiscalProfileLike): boolean {
  return Boolean(
    profile?.rut?.trim() &&
      profile?.legalName?.trim() &&
      profile?.address?.trim() &&
      profile?.commune?.trim() &&
      profile?.city?.trim(),
  );
}

type TotalsInput = {
  subtotalNet: unknown;
  exemptAmount: unknown;
  taxAmount: unknown;
  totalAmount: unknown;
};

function toTotals(input: TotalsInput) {
  return {
    subtotalNet: money(dec(String(input.subtotalNet ?? 0))),
    exemptAmount: money(dec(String(input.exemptAmount ?? 0))),
    taxAmount: money(dec(String(input.taxAmount ?? 0))),
    totalAmount: money(dec(String(input.totalAmount ?? 0))),
  };
}

/**
 * Crea el documento fiscal en estado PENDING dentro de la transacción de la
 * venta. Todavía no se envía a ningún proveedor/SII: folioSii, xmlContent,
 * pdfUrl e issuedAt quedan en null hasta la conexión real (fase diferida).
 */
export async function createPendingFiscalDocument(
  tx: Prisma.TransactionClient,
  input: {
    saleId: number;
    businessId?: number | null;
    storeId?: number | null;
    fiscalProfile?: FiscalProfileLike;
  } & TotalsInput,
) {
  const complete = fiscalProfileComplete(input.fiscalProfile);
  return tx.fiscalDocument.create({
    data: {
      businessId: input.businessId ?? null,
      storeId: input.storeId ?? null,
      saleId: input.saleId,
      type: complete ? "FACTURA" : "BOLETA",
      status: "PENDING",
      receiverRut: complete ? (input.fiscalProfile?.rut?.trim() ?? null) : null,
      receiverName: complete ? (input.fiscalProfile?.legalName?.trim() ?? null) : null,
      ...toTotals(input),
    },
  });
}

/**
 * Crea la nota de crédito pendiente vinculada a la devolución y, cuando
 * existe, al documento original de la venta. Tampoco se envía todavía.
 */
export async function createPendingCreditNote(
  tx: Prisma.TransactionClient,
  input: {
    saleReturnId: number;
    saleId: number;
    businessId?: number | null;
    storeId?: number | null;
    relatedDocumentId?: number | null;
    receiverRut?: string | null;
    receiverName?: string | null;
  } & TotalsInput,
) {
  return tx.fiscalDocument.create({
    data: {
      businessId: input.businessId ?? null,
      storeId: input.storeId ?? null,
      saleId: input.saleId,
      saleReturnId: input.saleReturnId,
      relatedDocumentId: input.relatedDocumentId ?? null,
      type: "NOTA_CREDITO",
      status: "PENDING",
      receiverRut: input.receiverRut ?? null,
      receiverName: input.receiverName ?? null,
      ...toTotals(input),
    },
  });
}
