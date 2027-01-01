export type SyncActivityKind =
  "full-snapshot" | "delta-update" | "version-check" | "unchanged-check";
export type SyncActivityEntry = {
  at: string;
  kind: SyncActivityKind;
  responseBytes: number;
};

function key(account: string) {
  const normalized = account.trim().toLowerCase();
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < normalized.length; index++) {
    const code = normalized.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
  }
  return `routino_sync_activity:${(first >>> 0).toString(16)}${(second >>> 0).toString(16)}`;
}
const kinds = new Set<SyncActivityKind>([
  "full-snapshot",
  "delta-update",
  "version-check",
  "unchanged-check",
]);
const maxEntries = 60;
const snapshots = new WeakMap<
  object,
  Map<string, { raw: string | null; entries: SyncActivityEntry[] }>
>();

function validEntry(value: unknown): value is SyncActivityEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.at === "string" &&
    Number.isFinite(Date.parse(entry.at)) &&
    kinds.has(entry.kind as SyncActivityKind) &&
    Number.isSafeInteger(entry.responseBytes) &&
    (entry.responseBytes as number) >= 0
  );
}

/** Store response-size metadata only. Workspace contents never enter this history. */
export function readSyncActivity(storage: Pick<Storage, "getItem">, account: string) {
  try {
    const storageKey = key(account);
    const raw = storage.getItem(storageKey);
    let cache = snapshots.get(storage);
    if (!cache) {
      cache = new Map();
      snapshots.set(storage, cache);
    }
    const previous = cache.get(storageKey);
    if (previous?.raw === raw) return previous.entries;
    const parsed = JSON.parse(raw || "[]");
    const entries = Array.isArray(parsed)
      ? parsed.filter(validEntry).slice(0, maxEntries)
      : ([] as SyncActivityEntry[]);
    cache.set(storageKey, { raw, entries });
    return entries;
  } catch {
    return [] as SyncActivityEntry[];
  }
}

export function recordSyncActivity(
  storage: Pick<Storage, "getItem" | "setItem">,
  account: string,
  entry: SyncActivityEntry,
) {
  if (!account.trim() || !validEntry(entry)) return false;
  try {
    storage.setItem(
      key(account),
      JSON.stringify([entry, ...readSyncActivity(storage, account)].slice(0, maxEntries)),
    );
    if (typeof window !== "undefined") window.dispatchEvent(new Event("routino:sync-activity"));
    return true;
  } catch {
    return false;
  }
}

export function clearSyncActivity(storage: Pick<Storage, "removeItem">, account: string) {
  try {
    storage.removeItem(key(account));
    if (typeof window !== "undefined") window.dispatchEvent(new Event("routino:sync-activity"));
    return true;
  } catch {
    return false;
  }
}

/** Prefer the actual response Content-Length; fall back to an uncompressed body estimate. */
export async function estimateResponseBytes(response: Response) {
  const contentLength = response.headers.get("content-length");
  if (contentLength && /^\d+$/.test(contentLength)) return Number(contentLength);
  return (await response.clone().arrayBuffer()).byteLength;
}
