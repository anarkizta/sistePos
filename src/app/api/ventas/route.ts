import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import type { PaymentMethod } from "@prisma/client";
import {
  AuthError,
  assertHasAnyPermission,
  assertHasPermission,
  getEffectivePermissionCodes,
  getSessionContextById,
} from "@/lib/auth";
import { assertStoreAccess } from "@/lib/store-access";
import {
  HttpError,
  applyStockDelta,
  assertSupervisorOrAuthorization,
  createTxAudit,
  dec,
  money,
  qtyDec,
  splitTax,
} from "@/lib/sale-service";
import { createPendingFiscalDocument } from "@/lib/fiscal";

type ItemInput = {
  productId?: number | string;
  storeProductId?: number | string;
  quantity?: number | string;
  discountAmount?: number | string;
};

type PaymentInput = {
  method?: string;
  amount?: number | string | null;
  comment?: string | null;
  reference?: string | null;
};

type SaleBody = {
  clientMutationId?: string | null;
  customerId?: number | null;
  source?: string | null;
  discountAmount?: number | string | null;
  discountAuthorizationId?: number | null;
  items?: ItemInput[];
  payments?: PaymentInput[];
};

const PAYMENT_METHODS: PaymentMethod[] = [
  "EFECTIVO",
  "TARJETA",
  "TRANSFERENCIA",
  "VALE",
  "CREDITO",
];

function parseDec(value: unknown, field: string) {
  if (value === null || value === undefined || value === "") {
    throw new HttpError(`${field} es obligatorio`, 400);
  }
  try {
    const d = dec(String(value));
    if (!d.isFinite()) throw new Error("no finite");
    return d;
  } catch {
    throw new HttpError(`${field} debe ser un numero valido`, 400);
  }
}

function parseOptionalDec(value: unknown, field: string) {
  if (value === null || value === undefined || value === "") return null;
  return parseDec(value, field);
}

function toMoneyString(value: unknown): string {
  return money(dec(String(value ?? 0))).toFixed(2);
}

function saleToJson(sale: {
  id: number;
  folio: number | null;
  shiftId: number;
  status: string;
  source: string;
  clientMutationId: string | null;
  customerId: number | null;
  totalAmount: unknown;
  paymentMethod: string;
  subtotalNet: unknown;
  exemptAmount: unknown;
  taxAmount: unknown;
  discountAmount: unknown;
  paidAmount: unknown;
  balanceAmount: unknown;
  createdAt: Date;
  completedAt: Date | null;
  items?: Array<Record<string, unknown>>;
  payments?: Array<Record<string, unknown>>;
}) {
  return {
    id: sale.id,
    folio: sale.folio,
    shiftId: sale.shiftId,
    status: sale.status,
    source: sale.source,
    clientMutationId: sale.clientMutationId,
    customerId: sale.customerId,
    totalAmount: toMoneyString(sale.totalAmount),
    paymentMethod: sale.paymentMethod,
    subtotalNet: sale.subtotalNet == null ? null : toMoneyString(sale.subtotalNet),
    exemptAmount: toMoneyString(sale.exemptAmount),
    taxAmount: toMoneyString(sale.taxAmount),
    discountAmount: toMoneyString(sale.discountAmount),
    paidAmount: sale.paidAmount == null ? null : toMoneyString(sale.paidAmount),
    balanceAmount: toMoneyString(sale.balanceAmount),
    createdAt: sale.createdAt.toISOString(),
    completedAt: sale.completedAt ? sale.completedAt.toISOString() : null,
    items: (sale.items ?? []).map((i) => ({
      ...i,
      quantity: String(i.quantity),
      unitPrice: toMoneyString(i.unitPrice),
      netUnitPrice: String(i.netUnitPrice),
      taxUnitAmount: String(i.taxUnitAmount),
      costUnit: toMoneyString(i.costUnit),
      discountAmount: toMoneyString(i.discountAmount),
      returnedQuantity: String(i.returnedQuantity),
    })),
    payments: (sale.payments ?? []).map((p) => ({
      ...p,
      amount: toMoneyString(p.amount),
    })),
  };
}

/** Listado de ventas por turno (para arqueo). */
export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);

    await assertHasAnyPermission(session.userId, ["venta_cobrar", "turno_cerrar", "turno_arqueo"]);
    const perms = await getEffectivePermissionCodes(session.userId);

    const { searchParams } = new URL(request.url);
    const shiftId = Number(searchParams.get("shiftId") ?? "");
    const limit = Math.min(Number(searchParams.get("limit") ?? "50") || 50, 200);
    if (!Number.isFinite(shiftId)) {
      return NextResponse.json({ error: "shiftId es obligatorio" }, { status: 400 });
    }

    const shift = await prisma.shift.findUnique({
      where: { id: shiftId },
      select: { id: true, storeId: true, userId: true, status: true },
    });
    if (!shift) {
      return NextResponse.json({ error: "Turno no encontrado" }, { status: 404 });
    }

    await assertStoreAccess(session.userId, shift.storeId);

    const isOwner = shift.userId === session.userId;
    const canArqueo = perms.has("turno_arqueo");
    const canViewOwn = isOwner && (perms.has("venta_cobrar") || perms.has("turno_cerrar"));
    if (!canArqueo && !canViewOwn) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const sales = await prisma.sale.findMany({
      where: { shiftId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        user: { select: { id: true, username: true, displayName: true } },
        payments: { select: { method: true, amount: true } },
      },
    });

    // Totales por metodo desde SalePayment. Ventas legacy sin pagos usan su metodo/total historico.
    const byMethod = new Map<string, { count: number; total: ReturnType<typeof dec> }>();
    for (const sale of sales) {
      if (sale.status === "CANCELLED") continue;
      if (sale.payments.length > 0) {
        const counted = new Set<string>();
        for (const p of sale.payments) {
          const cur = byMethod.get(p.method) ?? { count: 0, total: dec(0) };
          cur.total = cur.total.add(dec(String(p.amount)));
          if (!counted.has(p.method)) {
            cur.count += 1;
            counted.add(p.method);
          }
          byMethod.set(p.method, cur);
        }
      } else {
        const cur = byMethod.get(sale.paymentMethod) ?? { count: 0, total: dec(0) };
        cur.total = cur.total.add(dec(String(sale.totalAmount)));
        cur.count += 1;
        byMethod.set(sale.paymentMethod, cur);
      }
    }

    return NextResponse.json({
      shift: { id: shift.id, status: shift.status },
      sales: sales.map((s) => ({
        id: s.id,
        folio: s.folio,
        shiftId: s.shiftId,
        status: s.status,
        source: s.source,
        customerId: s.customerId,
        totalAmount: String(s.totalAmount),
        paymentMethod: s.paymentMethod,
        subtotalNet: s.subtotalNet == null ? null : String(s.subtotalNet),
        exemptAmount: String(s.exemptAmount),
        taxAmount: String(s.taxAmount),
        discountAmount: String(s.discountAmount),
        paidAmount: s.paidAmount == null ? null : String(s.paidAmount),
        balanceAmount: String(s.balanceAmount),
        payments: s.payments.map((p) => ({ method: p.method, amount: String(p.amount) })),
        createdAt: s.createdAt.toISOString(),
        user: s.user,
      })),
      totals: PAYMENT_METHODS.filter((m) => byMethod.has(m)).map((m) => ({
        paymentMethod: m,
        count: byMethod.get(m)!.count,
        totalAmount: money(byMethod.get(m)!.total).toFixed(2),
      })),
    });
  } catch (error) {
    console.error("Error en GET /api/ventas:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    return NextResponse.json({ error: "Error al listar ventas" }, { status: 500 });
  }
}

/**
 * Cobra una venta en el servidor: resuelve precios por sucursal, aplica una
 * sola regla especial por linea, descuenta stock con kardex y registra pagos.
 * El total nunca se confia al cliente.
 */
export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionId = Number(cookieStore.get("sp_session_id")?.value ?? "");
    const session = await getSessionContextById(sessionId);
    await assertHasPermission(session.userId, "venta_cobrar");

    let body: SaleBody;
    try {
      body = (await request.json()) as SaleBody;
    } catch {
      return NextResponse.json({ error: "JSON invalido" }, { status: 400 });
    }

    if (!Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ error: "La venta requiere al menos un producto" }, { status: 400 });
    }
    if (!Array.isArray(body.payments) || body.payments.length === 0) {
      return NextResponse.json({ error: "La venta requiere al menos un pago" }, { status: 400 });
    }

    const clientMutationId =
      typeof body.clientMutationId === "string" && body.clientMutationId.trim()
        ? body.clientMutationId.trim().slice(0, 80)
        : null;
    const source = String(body.source ?? "ONLINE").toUpperCase() === "OFFLINE" ? "OFFLINE" : "ONLINE";
    const globalDiscount = parseOptionalDec(body.discountAmount, "discountAmount") ?? dec(0);
    if (globalDiscount.lt(0)) {
      return NextResponse.json({ error: "discountAmount no puede ser negativo" }, { status: 400 });
    }

    const parsedItems = body.items.map((item, idx) => {
      const quantity = qtyDec(parseDec(item.quantity, `items[${idx}].quantity`));
      if (quantity.lte(0)) throw new HttpError(`items[${idx}].quantity debe ser mayor a 0`, 400);
      const discountAmount = parseOptionalDec(item.discountAmount, `items[${idx}].discountAmount`) ?? dec(0);
      if (discountAmount.lt(0)) throw new HttpError(`items[${idx}].discountAmount no puede ser negativo`, 400);
      const productId = item.productId != null ? Number(item.productId) : null;
      const storeProductId =
        item.storeProductId != null && String(item.storeProductId) !== ""
          ? Number(item.storeProductId)
          : null;
      if ((!productId || !Number.isFinite(productId)) && (!storeProductId || !Number.isFinite(storeProductId))) {
        throw new HttpError(`items[${idx}] requiere productId o storeProductId`, 400);
      }
      return { productId, storeProductId, quantity, lineDiscount: money(discountAmount) };
    });

    const parsedPayments = body.payments.map((p, idx) => {
      const method = String(p.method ?? "").toUpperCase() as PaymentMethod;
      if (!PAYMENT_METHODS.includes(method)) {
        throw new HttpError(`payments[${idx}].method invalido`, 400);
      }
      const amount = parseOptionalDec(p.amount, `payments[${idx}].amount`);
      if (amount != null && amount.lte(0)) {
        throw new HttpError(`payments[${idx}].amount debe ser mayor a 0`, 400);
      }
      return {
        method,
        amount: amount == null ? null : money(amount),
        comment: p.comment ? String(p.comment).slice(0, 200) : null,
        reference: p.reference ? String(p.reference).slice(0, 80) : null,
      };
    });

    const shiftSessionId = session.shiftId;
    if (!shiftSessionId || !Number.isFinite(shiftSessionId)) {
      return NextResponse.json(
        { error: "No hay turno de caja abierto en tu sesion. Abre turno en Turnos / Caja." },
        { status: 409 },
      );
    }

    const shift = await prisma.shift.findFirst({
      where: { id: shiftSessionId, status: "OPEN" },
      select: {
        id: true,
        storeId: true,
        terminalId: true,
        userId: true,
        businessId: true,
        store: { select: { businessId: true } },
      },
    });
    if (!shift) {
      return NextResponse.json(
        { error: "El turno ya no esta abierto. Vuelve a abrir turno o actualiza la sesion." },
        { status: 409 },
      );
    }
    if (shift.userId !== session.userId) {
      return NextResponse.json({ error: "El turno abierto no pertenece a tu usuario" }, { status: 403 });
    }
    await assertStoreAccess(session.userId, shift.storeId);

    const storeId = shift.storeId;
    const businessId = shift.businessId ?? shift.store.businessId ?? null;
    const customerId = body.customerId != null ? Number(body.customerId) : null;
    if (customerId != null && !Number.isFinite(customerId)) {
      return NextResponse.json({ error: "customerId invalido" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      if (clientMutationId) {
        const existing = await tx.sale.findUnique({
          where: { clientMutationId },
          include: { items: true, payments: true },
        });
        if (existing) return { sale: existing, created: false, creditWarning: null, fiscalDocument: null };
      }

      const manualDiscountTotal = money(
        globalDiscount.add(parsedItems.reduce((acc, i) => acc.add(i.lineDiscount), dec(0))),
      );

      let supervisorUserId: number | null = null;
      let usedAuthorizationId: number | null = null;
      if (manualDiscountTotal.gt(0)) {
        const authz = await assertSupervisorOrAuthorization(
          tx,
          session.userId,
          "descuento_aplicar",
          body.discountAuthorizationId ?? null,
          "SALE_DISCOUNT",
        );
        supervisorUserId = authz.supervisorUserId;
        usedAuthorizationId = authz.usedAuthorizationId;
      }

      let customer: {
        id: number;
        credit: unknown;
        creditLimit: unknown;
      fiscalProfile: { rut: string | null; legalName: string | null; address: string | null; commune: string | null; city: string | null } | null;
        businessId: number | null;
      } | null = null;
      if (customerId != null) {
        customer = await tx.customer.findUnique({
          where: { id: customerId },
          select: { id: true, credit: true, creditLimit: true, businessId: true, fiscalProfile: { select: { rut: true, legalName: true, address: true, commune: true, city: true } } },
        });
        if (!customer) throw new HttpError("Cliente no encontrado", 400);
        if (customer.businessId != null && businessId != null && customer.businessId !== businessId) {
          throw new HttpError("El cliente no pertenece a este negocio", 400);
        }
      }

      type ResolvedLine = {
        productId: number;
        storeProductId: number | null;
        productName: string;
        productCode: string | null;
        taxExempt: boolean;
        quantity: ReturnType<typeof qtyDec>;
        unitGross: ReturnType<typeof money>;
        priceRule: "NORMAL" | "MAYOREO" | "PROMOTION";
        costUnit: ReturnType<typeof money>;
        lineGross: ReturnType<typeof money>;
        lineDiscount: ReturnType<typeof money>;
        discountedGross: ReturnType<typeof money>;
        net: ReturnType<typeof money>;
        exempt: ReturnType<typeof money>;
        tax: ReturnType<typeof money>;
      };

      const lines: ResolvedLine[] = [];
      const now = new Date();

      for (const item of parsedItems) {
        let product: {
          id: number;
          barcode: string | null;
          name: string;
          price: unknown;
          taxExempt: boolean;
          isActive: boolean;
        } | null = null;
        let storeProduct: {
          id: number;
          salePrice: unknown;
          wholesalePrice: unknown;
          costAverage: unknown;
          stockQuantity: unknown;
        } | null = null;

        if (item.storeProductId) {
          const sp = await tx.storeProduct.findUnique({
            where: { id: item.storeProductId },
            include: { product: true },
          });
          if (!sp) throw new HttpError("Producto de sucursal no encontrado", 400);
          if (sp.storeId !== storeId) throw new HttpError("El producto no pertenece a esta sucursal", 400);
          storeProduct = sp;
          product = sp.product;
        } else if (item.productId) {
          product = await tx.product.findUnique({ where: { id: item.productId } });
          if (!product) throw new HttpError(`Producto no encontrado: ${item.productId}`, 400);
          storeProduct = await tx.storeProduct.findFirst({
            where: { storeId, productId: product.id },
          });
        }
        if (!product) throw new HttpError("Producto no encontrado", 400);
        if (!product.isActive) throw new HttpError(`Producto inactivo: ${product.name}`, 400);

        const basePrice = money(storeProduct ? dec(String(storeProduct.salePrice)) : dec(String(product.price)));

        type Candidate = { rule: "MAYOREO" | "PROMOTION"; price: ReturnType<typeof money>; priority: number };
        const candidates: Candidate[] = [];
        if (storeProduct?.wholesalePrice != null) {
          candidates.push({
            rule: "MAYOREO",
            price: money(dec(String(storeProduct.wholesalePrice))),
            priority: 0,
          });
        }
        const tiers = await tx.priceTier.findMany({
          where: {
            productId: product.id,
            isActive: true,
            OR: [{ storeId }, { storeId: null }],
          },
        });
        for (const tier of tiers) {
          if (businessId != null && tier.businessId != null && tier.businessId !== businessId) continue;
          if (tier.startsAt && tier.startsAt > now) continue;
          if (tier.endsAt && tier.endsAt < now) continue;
          if (dec(String(tier.minQty)).gt(item.quantity)) continue;
          if (tier.maxQty != null && dec(String(tier.maxQty)).lt(item.quantity)) continue;
          candidates.push({
            rule: "PROMOTION",
            price: money(dec(String(tier.price))),
            priority: tier.priority ?? 0,
          });
        }

        candidates.sort((a, b) => b.priority - a.priority || a.price.cmp(b.price));
        const chosen = candidates[0];

        const unitGross = chosen ? chosen.price : basePrice;
        const priceRule = chosen ? chosen.rule : "NORMAL";
        const costUnit = storeProduct ? money(dec(String(storeProduct.costAverage ?? 0))) : money(0);
        const lineGross = money(unitGross.mul(item.quantity));
        if (item.lineDiscount.gt(lineGross)) {
          throw new HttpError("El descuento de una linea supera el total de la linea", 400);
        }

        lines.push({
          productId: product.id,
          storeProductId: storeProduct?.id ?? null,
          productName: product.name,
          productCode: product.barcode ?? null,
          taxExempt: product.taxExempt,
          quantity: item.quantity,
          unitGross,
          priceRule,
          costUnit,
          lineGross,
          lineDiscount: item.lineDiscount,
          discountedGross: money(lineGross.sub(item.lineDiscount)),
          net: money(0),
          exempt: money(0),
          tax: money(0),
        });
      }

      const grossBeforeGlobal = lines.reduce((acc, l) => acc.add(l.lineGross), dec(0));
      const lineDiscountsTotal = lines.reduce((acc, l) => acc.add(l.lineDiscount), dec(0));
      const subtotalBeforeGlobal = grossBeforeGlobal.sub(lineDiscountsTotal);
      if (globalDiscount.gt(subtotalBeforeGlobal)) {
        throw new HttpError("El descuento global supera el total de la venta", 400);
      }

      // Descuento global proporcional; la ultima linea absorbe el redondeo.
      let allocated = dec(0);
      lines.forEach((line, idx) => {
        let alloc = dec(0);
        if (globalDiscount.gt(0) && subtotalBeforeGlobal.gt(0)) {
          if (idx === lines.length - 1) {
            alloc = globalDiscount.sub(allocated);
          } else {
            alloc = money(globalDiscount.mul(line.discountedGross).div(subtotalBeforeGlobal));
            allocated = allocated.add(alloc);
          }
        }
        line.lineDiscount = money(line.lineDiscount.add(alloc));
        line.discountedGross = money(line.lineGross.sub(line.lineDiscount));
        const split = splitTax(line.discountedGross, line.taxExempt);
        line.net = split.net;
        line.exempt = split.exempt;
        line.tax = split.tax;
      });

      const total = money(lines.reduce((acc, l) => acc.add(l.discountedGross), dec(0)));
      const subtotalNet = money(lines.reduce((acc, l) => acc.add(l.net), dec(0)));
      const exemptAmount = money(lines.reduce((acc, l) => acc.add(l.exempt), dec(0)));
      const taxAmount = money(lines.reduce((acc, l) => acc.add(l.tax), dec(0)));
      const discountTotal = money(lines.reduce((acc, l) => acc.add(l.lineDiscount), dec(0)));
      if (total.lte(0)) throw new HttpError("El total de la venta debe ser mayor a 0", 400);

      // Pagos: se permite omitir el monto en un pago (pago unico o resto en mixto).
      const missingIdx = parsedPayments.findIndex((p) => p.amount == null);
      if (missingIdx >= 0 && parsedPayments.filter((p) => p.amount == null).length > 1) {
        throw new HttpError("Solo un pago puede omitir el monto", 400);
      }
      const knownSum = parsedPayments.reduce(
        (acc, p) => (p.amount == null ? acc : acc.add(p.amount)),
        dec(0),
      );
      const payments = parsedPayments.map((p) => ({
        ...p,
        amount: money(p.amount ?? total.sub(dec(String(knownSum)))),
      }));
      void missingIdx;
      for (const p of payments) {
        if (p.amount.lte(0)) throw new HttpError("Cada pago debe ser mayor a 0", 400);
      }
      const paymentsSum = money(payments.reduce((acc, p) => acc.add(p.amount), dec(0)));
      if (!paymentsSum.eq(total)) {
        throw new HttpError(
          `La suma de pagos (${paymentsSum.toFixed(2)}) no coincide con el total (${total.toFixed(2)})`,
          400,
        );
      }

      const creditAmount = money(
        payments.filter((p) => p.method === "CREDITO").reduce((acc, p) => acc.add(p.amount), dec(0)),
      );
      if (creditAmount.gt(0) && customerId == null) {
        throw new HttpError("Para vender a credito se requiere un cliente", 400);
      }
      const paidAmount = money(total.sub(creditAmount));
      const status = creditAmount.gt(0) ? "CREDIT" : "COMPLETED";

      // Aviso (no bloqueo): el cliente supera su límite de crédito con esta venta.
      let creditWarning: {
        type: "CREDIT_LIMIT_EXCEEDED";
        creditLimit: string;
        currentBalance: string;
        projectedBalance: string;
        creditAmount: string;
      } | null = null;
      if (creditAmount.gt(0) && customer?.creditLimit != null) {
        const limit = money(dec(String(customer.creditLimit)));
        const currentBalance = dec(String(customer.credit ?? 0));
        const projectedBalance = money(currentBalance.add(creditAmount));
        if (projectedBalance.gt(limit)) {
          creditWarning = {
            type: "CREDIT_LIMIT_EXCEEDED",
            creditLimit: limit.toFixed(2),
            currentBalance: money(currentBalance).toFixed(2),
            projectedBalance: projectedBalance.toFixed(2),
            creditAmount: creditAmount.toFixed(2),
          };
        }
      }

      const last = await tx.sale.findFirst({
        where: { storeId },
        orderBy: { folio: "desc" },
        select: { folio: true },
      });
      const folio = (last?.folio ?? 0) + 1;

      const sale = await tx.sale.create({
        data: {
          businessId,
          storeId,
          terminalId: shift.terminalId,
          shiftId: shift.id,
          userId: session.userId,
          customerId,
          folio,
          status: status as never,
          source: source as never,
          clientMutationId,
          totalAmount: total,
          paymentMethod: payments[0].method,
          subtotalNet,
          exemptAmount,
          taxAmount,
          discountAmount: discountTotal,
          paidAmount,
          balanceAmount: creditAmount,
          completedAt: new Date(),
        },
      });

      for (const line of lines) {
        await tx.saleItem.create({
          data: {
            saleId: sale.id,
            storeProductId: line.storeProductId,
            productId: line.productId,
            productCode: line.productCode,
            productName: line.productName.slice(0, 160),
            quantity: line.quantity,
            unitPrice: line.unitGross,
            netUnitPrice: line.quantity.gt(0) ? line.net.div(line.quantity) : dec(0),
            taxUnitAmount: line.quantity.gt(0) ? line.tax.div(line.quantity) : dec(0),
            taxExempt: line.taxExempt,
            costUnit: line.costUnit,
            discountAmount: line.lineDiscount,
            priceRule: line.priceRule as never,
          },
        });

        await applyStockDelta(tx, {
          storeId,
          productId: line.productId,
          storeProductId: line.storeProductId,
          businessId,
          delta: line.quantity.neg(),
          type: "VENTA",
          unitCost: line.costUnit,
          userId: session.userId,
          shiftId: shift.id,
          saleId: sale.id,
          referenceType: "SALE",
          referenceId: sale.id,
          notes: `Venta folio ${folio}`,
        });
      }

      for (const p of payments) {
        await tx.salePayment.create({
          data: {
            saleId: sale.id,
            method: p.method,
            amount: p.amount,
            comment: p.comment,
            reference: p.reference,
          },
        });
      }

      if (creditAmount.gt(0) && customerId != null && customer) {
        const newBalance = money(dec(String(customer.credit ?? 0)).add(creditAmount));
        await tx.customer.update({ where: { id: customerId }, data: { credit: newBalance } });
        await tx.creditLedgerEntry.create({
          data: {
            customerId,
            type: "CARGO",
            amount: creditAmount,
            balanceAfter: newBalance,
            saleId: sale.id,
            createdByUserId: session.userId,
            notes: `Venta a credito folio ${folio}`,
          },
        });
      }

      const fiscalDocument = await createPendingFiscalDocument(tx, {
        saleId: sale.id,
        businessId: sale.businessId,
        storeId: sale.storeId,
        fiscalProfile: customer?.fiscalProfile ?? null,
        subtotalNet,
        exemptAmount,
        taxAmount,
        totalAmount: total,
      });

      await createTxAudit(tx, {
        actorUserId: session.userId,
        shiftId: shift.id,
        action: "VENTA_COBRAR",
        entityType: "Sale",
        entityId: sale.id,
        message: `Venta folio ${folio} (${source})`,
        dataJson: {
          folio,
          totalAmount: total.toFixed(2),
          discountAmount: discountTotal.toFixed(2),
          supervisorUserId,
          usedAuthorizationId,
          customerId,
          source,
          clientMutationId,
          fiscalDocumentId: fiscalDocument.id,
          fiscalDocumentType: fiscalDocument.type,
          payments: payments.map((p) => ({ method: p.method, amount: p.amount.toFixed(2) })),
        },
      });

      const full = await tx.sale.findUnique({
        where: { id: sale.id },
        include: { items: true, payments: true },
      });
      return { sale: full ?? sale, created: true, creditWarning, fiscalDocument: { id: fiscalDocument.id, type: fiscalDocument.type, status: fiscalDocument.status } };
    });

    const payload = saleToJson(result.sale as never);
    return NextResponse.json(
      { ...payload, creditWarning: result.creditWarning, fiscalDocument: result.fiscalDocument },
      { status: result.created ? 201 : 200 },
    );
  } catch (error) {
    console.error("Error en POST /api/ventas:", error);
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission ?? null },
        { status: error.status },
      );
    }
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    const code = (error as { code?: string })?.code;
    if (code === "P2002") {
      return NextResponse.json(
        { error: "La venta ya fue registrada (folio o registro duplicado). Actualiza el POS." },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: "Error al registrar venta" }, { status: 500 });
  }
}
