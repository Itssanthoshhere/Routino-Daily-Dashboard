export const deviceSyncHeartbeatMs = 4 * 60_000;
const reportKey = (account: string) => `routino_device_sync_report:${account.trim().toLowerCase()}`;

/** Claim one heartbeat per account and browser profile across open tabs. */
export function claimDeviceSyncReport(
  storage: Pick<Storage, "getItem" | "setItem">,
  account: string,
  now: number,
) {
  try {
    const key = reportKey(account);
    const raw = storage.getItem(key);
    const last = raw === null ? NaN : Number(raw);
    if (Number.isFinite(last) && now >= last && now - last < deviceSyncHeartbeatMs) return false;
    storage.setItem(key, String(now));
  } catch {
    // Device reporting remains best effort when browser storage is unavailable.
  }
  return true;
}
