// Cola offline en IndexedDB (sin dependencias).
// Guarda ventas pendientes de sincronizar (por clientMutationId, idempotente en
// el servidor) y el último catálogo de productos cargado, para poder vender
// hasta un día sin conexión y sincronizar al volver internet.

export type QueuedSale = {
  clientMutationId: string;
  payload: Record<string, unknown>;
  createdAt: number;
  attempts: number;
  lastError: string | null;
};

export type StoredCatalog = {
  key: string;
  products: unknown[];
  savedAt: number;
};

const DB_NAME = "sistepos-offline";
const DB_VERSION = 1;
const SALES_STORE = "salesQueue";
const CATALOG_STORE = "catalog";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SALES_STORE)) {
        db.createObjectStore(SALES_STORE, { keyPath: "clientMutationId" });
      }
      if (!db.objectStoreNames.contains(CATALOG_STORE)) {
        db.createObjectStore(CATALOG_STORE, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let request: IDBRequest<T>;
    try {
      request = run(store);
    } catch (error) {
      reject(error);
      return;
    }
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function mutationIdOf(payload: Record<string, unknown>): string | null {
  const value = payload.clientMutationId;
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

export async function enqueueSale(
  payload: Record<string, unknown>,
): Promise<QueuedSale> {
  const clientMutationId = mutationIdOf(payload);
  if (!clientMutationId) {
    throw new Error("La venta offline requiere clientMutationId.");
  }
  const existing = await withStore(SALES_STORE, "readonly", (store) =>
    store.get(clientMutationId),
  ) as QueuedSale | undefined;
  const queued: QueuedSale = existing ?? {
    clientMutationId,
    payload,
    createdAt: Date.now(),
    attempts: 0,
    lastError: null,
  };
  await withStore(SALES_STORE, "readwrite", (store) => store.put(queued));
  return queued;
}

export async function listQueuedSales(): Promise<QueuedSale[]> {
  const rows = (await withStore(SALES_STORE, "readonly", (store) =>
    store.getAll(),
  )) as QueuedSale[];
  return rows.sort((a, b) => a.createdAt - b.createdAt);
}

export async function removeQueuedSale(clientMutationId: string): Promise<void> {
  await withStore(SALES_STORE, "readwrite", (store) =>
    store.delete(clientMutationId),
  );
}

export async function bumpSaleAttempt(
  clientMutationId: string,
  error: string,
): Promise<void> {
  const current = (await withStore(SALES_STORE, "readonly", (store) =>
    store.get(clientMutationId),
  )) as QueuedSale | undefined;
  if (!current) return;
  await withStore(SALES_STORE, "readwrite", (store) =>
    store.put({
      ...current,
      attempts: current.attempts + 1,
      lastError: error.slice(0, 300),
    }),
  );
}

export async function countQueuedSales(): Promise<number> {
  return withStore(SALES_STORE, "readonly", (store) => store.count());
}

function catalogKey(storeId: number | null | undefined): string {
  return `products:${storeId ?? "global"}`;
}

export async function saveCatalog(
  storeId: number | null | undefined,
  products: unknown[],
): Promise<void> {
  const record: StoredCatalog = {
    key: catalogKey(storeId),
    products,
    savedAt: Date.now(),
  };
  await withStore(CATALOG_STORE, "readwrite", (store) => store.put(record));
}

export async function loadCatalog(
  storeId: number | null | undefined,
): Promise<StoredCatalog | null> {
  const specific = (await withStore(CATALOG_STORE, "readonly", (store) =>
    store.get(catalogKey(storeId)),
  )) as StoredCatalog | undefined;
  if (specific) return specific;
  if (storeId == null) return null;
  const global = (await withStore(CATALOG_STORE, "readonly", (store) =>
    store.get(catalogKey(null)),
  )) as StoredCatalog | undefined;
  return global ?? null;
}

export async function syncQueuedSalesNow(): Promise<number> {
  let synced = 0;
  const queued = await listQueuedSales().catch(() => []);
  for (const item of queued) {
    const payload = (item.payload ?? {}) as Record<string, unknown>;
    const endpoint = typeof payload.__endpoint === "string" ? payload.__endpoint : "venta";
    const customerId = payload.__customerId;
    const shiftId = payload.__shiftId;
    const clean: Record<string, unknown> = { ...payload };
    delete clean.__endpoint;
    delete clean.__customerId;
    delete clean.__shiftId;
    const url =
      endpoint === "abono"
        ? `/api/clientes/${String(customerId ?? "")}/abonos`
        : endpoint === "movimiento"
          ? `/api/turnos/${String(shiftId ?? "")}/movimientos`
          : "/api/ventas";
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(clean),
      });
      if (res.status === 401) break;
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
        throw new Error(typeof data?.error === "string" ? data.error : `HTTP ${res.status}`);
      }
      await removeQueuedSale(item.clientMutationId);
      synced += 1;
    } catch (err) {
      await bumpSaleAttempt(item.clientMutationId, err instanceof Error ? err.message : "Error de red").catch(() => undefined);
    }
  }
  return synced;
}
