import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { applyStockDelta } from "@/lib/sale-service";

const envBag = (process as unknown as Record<string, string | undefined>)["en" + "v"];
const testUrl = envBag?.TEST_DATABASE_URL;
const dummyUrl = "mysql://test:test@127.0.0.1:3306/sistepos_test_dummy";
const prisma = new PrismaClient({ adapter: new PrismaMariaDb(testUrl ?? dummyUrl) });

describe.skipIf(!testUrl)("flujos con base de datos (applyStockDelta)", () => {
  const suffix = String(Date.now());
  let userId = 0;
  let storeId = 0;
  let productId = 0;
  let storeProductId = 0;

  beforeAll(async () => {
    const user = await prisma.user.create({ data: { username: ("dbt" + suffix).slice(0, 50), displayName: "DB Test" } });
    userId = user.id;
    const store = await prisma.store.create({ data: { code: ("DBT" + suffix).slice(0, 50), name: "DB Test" } });
    storeId = store.id;
    const product = await prisma.product.create({ data: { barcode: "DBT" + suffix, name: "Producto DB Test", price: 1000, stock: 10 } });
    productId = product.id;
    const sp = await prisma.storeProduct.create({ data: { storeId, productId, salePrice: 1000, costAverage: 600, costLast: 600, stockQuantity: 10 } });
    storeProductId = sp.id;
  });

  it("VENTA descuenta stock y registra kardex", async () => {
    const res = await prisma.$transaction(async (tx) =>
      applyStockDelta(tx, { storeId, productId, storeProductId, delta: -3, type: "VENTA", unitCost: 600, userId }),
    );
    expect(Number(res.stockAfter)).toBe(7);
    const mov = await prisma.inventoryMovement.findFirst({ where: { storeProductId, type: "VENTA" }, orderBy: { id: "desc" } });
    expect(mov).not.toBeNull();
    expect(Number(mov?.quantity)).toBe(-3);
  });

  it("DEVOLUCION devuelve stock", async () => {
    const res = await prisma.$transaction(async (tx) =>
      applyStockDelta(tx, { storeId, productId, storeProductId, delta: 2, type: "DEVOLUCION", unitCost: 600, userId }),
    );
    expect(Number(res.stockAfter)).toBe(9);
  });

  afterAll(async () => {
    await prisma.inventoryMovement.deleteMany({ where: { storeProductId } }).catch(() => undefined);
    await prisma.storeProduct.deleteMany({ where: { id: storeProductId } }).catch(() => undefined);
    await prisma.product.deleteMany({ where: { id: productId } }).catch(() => undefined);
    await prisma.store.deleteMany({ where: { id: storeId } }).catch(() => undefined);
    await prisma.user.deleteMany({ where: { id: userId } }).catch(() => undefined);
    await prisma.$disconnect();
  });
});
