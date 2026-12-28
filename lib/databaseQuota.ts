/** Quota details are recognised locally; never expose provider error strings or credentials. */
export const quotaMessage =
  "Database transfer or usage quota reached. Changes remain on this device. Automatic retries are paused; use Retry sync after quota is restored.";
export function databaseQuotaDetected(value: unknown): boolean {
  if (!value) return false;
  const record = typeof value === "object" ? (value as Record<string, unknown>) : {};
  if (record.code === "DATABASE_QUOTA") return true;
  const text = [typeof value === "string" ? value : "", record.message, record.error]
    .filter((v) => typeof v === "string")
    .join(" ");
  return /(?:exceed(?:ed|s)?|reached|out of|used all).{0,100}(?:quota|(?:network|data) transfer)|(?:quota|(?:network|data) transfer).{0,100}(?:exceed(?:ed|s)?|reached|limit|exhausted)/i.test(
    text,
  );
}
export function safeDatabaseError(error: unknown, fallback: string): Error {
  return databaseQuotaDetected(error)
    ? Object.assign(new Error(quotaMessage), { code: "DATABASE_QUOTA" })
    : new Error(fallback);
}
export function databaseFailure(error: unknown, fallback: string) {
  return databaseQuotaDetected(error)
    ? { error: quotaMessage, code: "DATABASE_QUOTA" }
    : { error: fallback };
}
export const quotaPauseKey = (account: string) =>
  `routino_database_quota:${account.trim().toLowerCase()}`;
// Browser-only fallback keeps retries paused when persistence is unavailable.
const browserPauses = new Set<string>();
type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export function quotaPaused(storage: StorageLike | null, account?: string | null) {
  if (!account) return false;
  if (typeof window !== "undefined" && browserPauses.has(account.trim().toLowerCase())) return true;
  try {
    return storage?.getItem(quotaPauseKey(account)) === "paused";
  } catch {
    return false;
  }
}
/** Accessing localStorage itself can throw when browser storage is disabled. */
export function browserQuotaPaused(account?: string | null) {
  let storage: StorageLike | null = null;
  try {
    storage = localStorage;
  } catch {}
  return quotaPaused(storage, account);
}
export function setQuotaPaused(storage: StorageLike, account: string, paused: boolean) {
  if (!account.trim()) return;
  if (paused) storage.setItem(quotaPauseKey(account), "paused");
  else storage.removeItem(quotaPauseKey(account));
}
/** Storage failures must not let a quota error hide the existing local outbox. */
export function pauseBrowserQuota(account: string) {
  try {
    setQuotaPaused(localStorage, account, true);
    browserPauses.delete(account.trim().toLowerCase());
  } catch {
    if (typeof window !== "undefined") browserPauses.add(account.trim().toLowerCase());
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event("routino:database-quota"));
}
export function resumeBrowserQuota(account: string) {
  // A failed removal must leave the pause intact rather than silently restarting retries.
  setQuotaPaused(localStorage, account, false);
  browserPauses.delete(account.trim().toLowerCase());
  window.dispatchEvent(new Event("routino:database-quota"));
}
