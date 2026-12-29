// Cola de checadas sin conexión (IndexedDB) y bitácora local de las que ya no se pudieron registrar
// (localStorage, sin la contraseña). La contraseña (o el NIP) se guarda solo mientras la checada espera: se borra en cuanto el back responde.

export interface QueuedCheck {
  id?: number;
  employeeNumber: number;
  password?: string;
  // Nombre anterior de password: checadas guardadas antes de actualizar la tablet
  nip?: string;
  capturedAt: string;
}

export interface LogEntry {
  at: string;
  employeeNumber: number;
  capturedAt: string;
  message: string;
}

const DB_NAME = "gia-checker";
const STORE = "queue";
const LOG_KEY = "gia-checker-log";
const LOG_MAX = 100;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const enqueueCheck = (check: Omit<QueuedCheck, "id">) => withStore("readwrite", (store) => store.add(check));

/** En el orden en que se guardaron (la llave es autoincremental). */
export const queuedChecks = () => withStore<QueuedCheck[]>("readonly", (store) => store.getAll() as IDBRequest<QueuedCheck[]>);

export const removeQueued = (id: number) => withStore("readwrite", (store) => store.delete(id));

export const clearQueue = () => withStore("readwrite", (store) => store.clear());

export function readLog(): LogEntry[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(LOG_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addLog(entry: LogEntry) {
  window.localStorage.setItem(LOG_KEY, JSON.stringify([entry, ...readLog()].slice(0, LOG_MAX)));
}
