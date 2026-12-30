import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import prisma from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import {
  AuthError,
  assertHasAnyPermission,
  assertHasPermission,
  getSessionContextById,
} from "@/lib/auth";
import { assertStoreAccess } from "@/lib/store-access";
import { HttpError, dec, money } from "@/lib/sale-service";

// Reportes internos (Bloque 7). No emiten documentos fiscales ni se conectan
// al SII: solo agregan ventas ya registradas, excluyendo las canceladas.

async function getSession() {
  const cookieStore = await cookies();
  const raw = cookieStore.get("sp_session_id")?.value ?? "";
  return getSessionContextById(Number(raw));
}

function parseDayParam(value: string | null, fallback: Date): Date {
  if (!value) return fallback;
  const d = new Date(`${value}T00:00:00`);
  if (Number.isNaN(d.getTime())) throw new HttpError("Fecha inválida", 400);
  return d;
}

type SaleRow = Prisma.SaleGetPayload<{
  include: { items: true; payments: true };
}>;

function decSum(values: unknown[]): ReturnType<typeof dec> {
  return values.reduce<ReturnType<typeof dec>>((acc, v) => acc.add(dec(String(v ?? 0))), dec(0));
}

function moneyStr(value: unknown): string {
  return money(dec(String(value ?? 0))).toFixed(2);
}

export async function GET(request: Request) {
  try {
    const session = await getSession();
    const url = new URL(request.url);
    const type = url.searchParams.get("type") ?? "ventas";
    if (!["corte-dia", "ventas", "ganancia", "iva-mensual"].includes(type)) {
      throw new HttpError("Tipo de reporte inválido", 400);
    }
    if (type === "ganancia") {
      await assertHasPermission(session.userId, "reporte_ganancias_ver");
    } else {
      await assertHasAnyPermission(session.userId, [
        "reporte_ventas_ver",
        "reporte_ganancias_ver",
      ]);
    }

    const storeParam = url.searchParams.get("storeId");
    const storeId = storeParam ? Number(storeParam) : session.storeId;
    if (!storeId || Number.isNaN(storeId)) {
      throw new HttpError("Indica una sucursal", 400);
    }
    await assertStoreAccess(session.userId, storeId);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const from = parseDayParam(url.searchParams.get("from"), today);
    const to = parseDayParam(url.searchParams.get("to"), from);
    const toExclusive = new Date(to);
    toExclusive.setDate(toExclusive.getDate() + 1);
    if (toExclusive <= from) throw new HttpError("Rango de fechas inválido", 400);

    const userIdParam = url.searchParams.get("userId");
    const customerIdParam = url.searchParams.get("customerId");

    const sales = await prisma.sale.findMany({
      where: {
        storeId,
        status: { not: "CANCELLED" },
        createdAt: { gte: from, lt: toExclusive },
        ...(userIdParam ? { userId: Number(userIdParam) } : {}),
        ...(customerIdParam ? { customerId: Number(customerIdParam) } : {}),
      },
      include: { items: true, payments: true },
      orderBy: { createdAt: "asc" },
    });
    const rowsData: SaleRow[] = sales as unknown as SaleRow[];

    if (type === "ganancia") {
      type ProductAgg = { productId: number | null; productName: string; quantity: ReturnType<typeof dec>; ganancia: ReturnType<typeof dec>; ingresos: ReturnType<typeof dec> };
      const byProduct = new Map<string, ProductAgg>();
      let gananciaTotal = dec(0);
      let ingresosTotal = dec(0);
      let costoTotal = dec(0);
      for (const sale of rowsData) {
        for (const item of sale.items) {
          const qty = dec(String(item.quantity));
          const returned = dec(String(item.returnedQuantity ?? 0));
          const effectiveQty = qty.sub(returned);
          if (effectiveQty.lte(0)) continue;
          const unitDiscount = qty.gt(0)
            ? dec(String(item.discountAmount ?? 0)).div(qty)
            : dec(0);
          const unitPrice = dec(String(item.unitPrice));
          const unitCost = dec(String(item.costUnit ?? 0));
          const ingreso = money(effectiveQty.mul(unitPrice.sub(unitDiscount)));
          const costo = money(effectiveQty.mul(unitCost));
          const ganancia = money(ingreso.sub(costo));
          gananciaTotal = gananciaTotal.add(ganancia);
          ingresosTotal = ingresosTotal.add(ingreso);
          costoTotal = costoTotal.add(costo);
          const key = `${item.productId ?? "sin-id"}:${item.productName}`;
          const agg = byProduct.get(key) ?? {
            productId: item.productId ?? null,
            productName: item.productName,
            quantity: dec(0),
            ganancia: dec(0),
            ingresos: dec(0),
          };
          agg.quantity = agg.quantity.add(effectiveQty);
          agg.ganancia = agg.ganancia.add(ganancia);
          agg.ingresos = agg.ingresos.add(ingreso);
          byProduct.set(key, agg);
        }
      }
      const rows = [...byProduct.values()]
        .sort((a, b) => b.ganancia.comparedTo(a.ganancia))
        .map((agg) => ({
          productId: agg.productId,
          productName: agg.productName,
          quantity: agg.quantity.toFixed(3),
          ingresos: moneyStr(agg.ingresos),
          ganancia: money(agg.ganancia).toFixed(2),
        }));
      return NextResponse.json({
        type,
        storeId,
        from: from.toISOString(),
        to: to.toISOString(),
        summary: {
          ventas: rowsData.length,
          ingresos: money(ingresosTotal).toFixed(2),
          costo: money(costoTotal).toFixed(2),
          ganancia: money(gananciaTotal).toFixed(2),
        },
        rows,
      });
    }

    if (type === "iva-mensual") {
      type MonthAgg = { month: string; count: number; neto: ReturnType<typeof dec>; exento: ReturnType<typeof dec>; iva: ReturnType<typeof dec>; descuento: ReturnType<typeof dec>; total: ReturnType<typeof dec> };
      const byMonth = new Map<string, MonthAgg>();
      for (const sale of rowsData) {
        const month = sale.createdAt.toISOString().slice(0, 7);
        const agg = byMonth.get(month) ?? {
          month,
          count: 0,
          neto: dec(0),
          exento: dec(0),
          iva: dec(0),
          descuento: dec(0),
          total: dec(0),
        };
        agg.count += 1;
        agg.neto = agg.neto.add(dec(String(sale.subtotalNet ?? 0)));
        agg.exento = agg.exento.add(dec(String(sale.exemptAmount ?? 0)));
        agg.iva = agg.iva.add(dec(String(sale.taxAmount ?? 0)));
        agg.descuento = agg.descuento.add(dec(String(sale.discountAmount ?? 0)));
        agg.total = agg.total.add(dec(String(sale.totalAmount)));
        byMonth.set(month, agg);
      }
      const rows = [...byMonth.values()]
        .sort((a, b) => a.month.localeCompare(b.month))
        .map((agg) => ({
          month: agg.month,
          count: agg.count,
          neto: moneyStr(agg.neto),
          exento: moneyStr(agg.exento),
          iva: moneyStr(agg.iva),
          descuento: moneyStr(agg.descuento),
          total: moneyStr(agg.total),
        }));
      return NextResponse.json({
        type,
        storeId,
        from: from.toISOString(),
        to: to.toISOString(),
        summary: {
          meses: rows.length,
          neto: moneyStr(decSum(rowsData.map((s) => s.subtotalNet))),
          exento: moneyStr(decSum(rowsData.map((s) => s.exemptAmount))),
          iva: moneyStr(decSum(rowsData.map((s) => s.taxAmount))),
          totalVentas: moneyStr(decSum(rowsData.map((s) => s.totalAmount))),
        },
        rows,
      });
    }

    // Totales por método de pago (pagos mixtos; respaldo legacy si no hay pagos).
    const byMethod = new Map<string, ReturnType<typeof dec>>();
    const addMethod = (method: string, amount: unknown) => {
      byMethod.set(method, (byMethod.get(method) ?? dec(0)).add(dec(String(amount ?? 0))));
    };
    for (const sale of rowsData) {
      if (sale.payments.length > 0) {
        for (const p of sale.payments) addMethod(p.method, p.amount);
      } else {
        addMethod(sale.paymentMethod, sale.totalAmount);
      }
    }
    const methodSummary: Record<string, string> = {};
    for (const [method, amount] of [...byMethod.entries()].sort()) {
      methodSummary[method] = money(amount).toFixed(2);
    }

    if (type === "corte-dia") {
      type DayAgg = { day: string; count: number;total: ReturnType<typeof dec>; neto: ReturnType<typeof dec>; exento: ReturnType<typeof dec>; iva: ReturnType<typeof dec> };
      const byDay = new Map<string, DayAgg>();
      for (const sale of rowsData) {
        const day = sale.createdAt.toISOString().slice(0, 10);
        const agg = byDay.get(day) ?? {
          day, count: 0, total: dec(0), neto: dec(0), exento: dec(0), iva: dec(0),
        };
        agg.count += 1;
        agg.total = agg.total.add(dec(String(sale.totalAmount)));
        agg.neto = agg.neto.add(dec(String(sale.subtotalNet ?? 0)));
        agg.exento = agg.exento.add(dec(String(sale.exemptAmount ?? 0)));
        agg.iva = agg.iva.add(dec(String(sale.taxAmount ?? 0)));
        byDay.set(day, agg);
      }
      const rows = [...byDay.values()]
        .sort((a, b) => a.day.localeCompare(b.day))
        .map((agg) => ({
          day: agg.day,
          count: agg.count,
          neto: moneyStr(agg.neto),
          exento: moneyStr(agg.exento),
          iva: moneyStr(agg.iva),
          total: moneyStr(agg.total),
        }));
      return NextResponse.json({
        type,
        storeId,
        from: from.toISOString(),
        to: to.toISOString(),
        summary: {
          ventas: rowsData.length,
          totalVentas: moneyStr(decSum(rowsData.map((s) => s.totalAmount))),
          neto: moneyStr(decSum(rowsData.map((s) => s.subtotalNet))),
          exento: moneyStr(decSum(rowsData.map((s) => s.exemptAmount))),
          iva: moneyStr(decSum(rowsData.map((s) => s.taxAmount))),
          porMetodo: methodSummary,
        },
        rows,
      });
    }

    // ventas (detalle por periodo/sucursal/cajero/cliente)
    const rows = rowsData.map((sale) => ({
      id: sale.id,
      folio: sale.folio,
      createdAt: sale.createdAt.toISOString(),
      status: sale.status,
      userId: sale.userId,
      customerId: sale.customerId,
      totalAmount: moneyStr(sale.totalAmount),
      subtotalNet: moneyStr(sale.subtotalNet),
      exemptAmount: moneyStr(sale.exemptAmount),
      taxAmount: moneyStr(sale.taxAmount),
      discountAmount: moneyStr(sale.discountAmount),
      paymentMethod: sale.paymentMethod,
    }));
    return NextResponse.json({
      type,
      storeId,
      from: from.toISOString(),
      to: to.toISOString(),
      summary: {
        ventas: rowsData.length,
        totalVentas: moneyStr(decSum(rowsData.map((s) => s.totalAmount))),
        neto: moneyStr(decSum(rowsData.map((s) => s.subtotalNet))),
        exento: moneyStr(decSum(rowsData.map((s) => s.exemptAmount))),
        iva: moneyStr(decSum(rowsData.map((s) => s.taxAmount))),
        descuento: moneyStr(decSum(rowsData.map((s) => s.discountAmount))),
        porMetodo: methodSummary,
      },
      rows,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json(
        { error: error.message, requiredPermission: error.requiredPermission },
        { status: error.status },
      );
    }
    if (error instanceof HttpError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return NextResponse.json({ error: "Error al generar el reporte" }, { status: 500 });
  }
}
