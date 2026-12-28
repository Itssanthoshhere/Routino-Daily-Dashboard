type Reader = Pick<Storage, "getItem">;
/** Export only this account's outboxes. Never clear them or include session/credential storage. */
export function pendingSaveSnapshot(storage: Reader, account: string, now = new Date()) {
  const email = account.trim().toLowerCase();
  if (!email || !email.includes("@"))
    throw Error("Sign in to select an account before exporting pending changes.");
  const read = (key: string) => {
    const raw = storage.getItem(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return { unreadableRaw: raw };
    }
  };
  const core = read(`routino_workspace_pending:${email}`),
    tracker = read(`routino_trackers_v2:${email}`);
  const corePending =
    core &&
    typeof core === "object" &&
    Object.keys(core).some((key) => !["expectedCoreRevision", "expectedAccount"].includes(key));
  const trackerPending =
    tracker && (tracker.pending === true || typeof tracker.unreadableRaw === "string");
  return {
    format: "routino-pending-changes",
    version: 1,
    account: email,
    exportedAt: now.toISOString(),
    warning:
      "This file contains local, unconfirmed changes and may contain private data. It is not a confirmed cloud backup or an automatic restore instruction.",
    core: corePending ? core : null,
    trackers: trackerPending ? tracker : null,
  };
}
