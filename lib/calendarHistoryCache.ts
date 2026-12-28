import type { CalendarArchive } from "@/hooks/useCalendarHistory";

// Calendar data is read-only. A checkpoint is persisted in the same IndexedDB
// record as its complete snapshot, so a failed write never advances it alone.
const name = "routino-calendar-history";
const store = "archives";
let generation = 0;
let memory: { account: string; data: CalendarArchive } | null = null;
export function calendarMemory(account: string | null) {
  return memory?.account === account ? memory.data : null;
}
export function rememberCalendar(account: string, data: CalendarArchive) {
  memory = { account, data };
}
export function clearCalendarMemory() {
  memory = null;
}
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Storage unavailable"));
      return;
    }
    const request = indexedDB.open(name, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(store);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Storage blocked"));
  });
}
export async function readCalendarCache(account: string): Promise<CalendarArchive | null> {
  try {
    const db = await open();
    try {
      return await new Promise((resolve, reject) => {
        const request = db.transaction(store, "readonly").objectStore(store).get(account);
        request.onsuccess = () => {
          const data = request.result as CalendarArchive | undefined;
          resolve(
            data && typeof data.checkpoint === "string" && Array.isArray(data.events) ? data : null,
          );
        };
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  } catch {
    return null;
  }
}
export async function writeCalendarCache(account: string, data: CalendarArchive) {
  if (!data.checkpoint) return;
  const current = generation;
  try {
    const db = await open();
    try {
      if (current !== generation) return;
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, "readwrite");
        tx.objectStore(store).put(data, account);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    /* Memory-only sync remains available. */
  }
}
export async function clearCalendarCache() {
  generation++;
  clearCalendarMemory();
  try {
    const db = await open();
    try {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(store, "readwrite");
        tx.objectStore(store).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  } catch {
    /* Signing out must still work if storage is unavailable. */
  }
}
