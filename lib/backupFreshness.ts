import { writeBrowserStorage } from "@/lib/accountStorage";

export const backupFreshnessEvent = "routino:export-freshness";
export const backupFreshnessKey = (email?: string | null) =>
  `routino_export_freshness:${email?.trim().toLowerCase() || "guest"}`;
export type BackupFreshnessRecord = {
  version: 1;
  reminderDays: number;
  lastExport?: { requestedAt: string; fingerprint: string };
};
export const backupReminderDays = [0, 7, 14, 30] as const;
export function parseBackupFreshness(raw: string | null): BackupFreshnessRecord {
  if (!raw) return { version: 1, reminderDays: 7 };
  const value = JSON.parse(raw);
  if (value?.version !== 1 || !backupReminderDays.includes(value.reminderDays))
    throw new Error("Invalid export history");
  if (
    value.lastExport !== undefined &&
    (!value.lastExport ||
      typeof value.lastExport.requestedAt !== "string" ||
      !Number.isFinite(Date.parse(value.lastExport.requestedAt)) ||
      typeof value.lastExport.fingerprint !== "string" ||
      !/^[a-f0-9]{64}$/.test(value.lastExport.fingerprint))
  )
    throw new Error("Invalid export history");
  return {
    version: 1,
    reminderDays: value.reminderDays,
    ...(value.lastExport
      ? {
          lastExport: {
            requestedAt: value.lastExport.requestedAt,
            fingerprint: value.lastExport.fingerprint,
          },
        }
      : {}),
  };
}
/** Match only fields included in the portable JSON export. Never persist their contents here. */
export function serializeBackupData(data: Record<string, unknown>): string {
  const canonical = (value: unknown): unknown =>
    Array.isArray(value)
      ? value.map(canonical)
      : value && typeof value === "object"
        ? Object.fromEntries(
            Object.entries(value)
              .filter(([, v]) => v !== undefined)
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([k, v]) => [k, canonical(v)]),
          )
        : value;
  return JSON.stringify(canonical(data));
}
/** Estimate the same UTF-8 JSON file produced by the explicit download action. */
export function estimateWorkspaceExportBytes(serialized: string, appName: string): number {
  const json = JSON.stringify(
    {
      version: "1.0.0",
      exportedAt: "2000-01-01T00:00:00.000Z",
      appName,
      data: JSON.parse(serialized),
    },
    null,
    2,
  );
  return new TextEncoder().encode(json).byteLength;
}
export function formatWorkspaceExportSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}
export async function backupFingerprint(serialized: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(serialized));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
export function backupFreshness(
  record: BackupFreshnessRecord,
  fingerprint: string | null,
  now: number,
) {
  const at = record.lastExport ? Date.parse(record.lastExport.requestedAt) : NaN;
  const valid = Number.isFinite(at) && at <= now;
  return {
    changed: valid && fingerprint ? record.lastExport!.fingerprint !== fingerprint : null,
    due: record.reminderDays > 0 && (!valid || now - at >= record.reminderDays * 86400000),
    requestedAt: valid ? record.lastExport!.requestedAt : null,
  };
}
export function saveBackupFreshness(
  email: string | null | undefined,
  record: BackupFreshnessRecord,
) {
  writeBrowserStorage(backupFreshnessKey(email), JSON.stringify(record));
  window.dispatchEvent(new Event(backupFreshnessEvent));
}
/** Browser download initiation is observable; successful saving to disk is not. */
export async function requestWorkspaceExport(
  data: Record<string, unknown>,
  email: string | null | undefined,
  appName: string,
  stillCurrent: () => boolean,
) {
  const serialized = serializeBackupData(data);
  let fingerprint: string | null = null;
  try {
    fingerprint = await backupFingerprint(serialized);
  } catch {
    /* Export remains available when hashing is unavailable. */
  }
  if (!stillCurrent()) throw new Error("Account changed. Reopen export before downloading.");
  const requestedAt = new Date().toISOString();
  const url = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          { version: "1.0.0", exportedAt: requestedAt, appName, data: JSON.parse(serialized) },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `routino-workspace-backup-${requestedAt.slice(0, 10)}.json`;
  try {
    document.body.appendChild(anchor);
    anchor.click();
  } finally {
    anchor.remove();
    URL.revokeObjectURL(url);
  }
  if (!fingerprint) return false;
  try {
    const previous = parseBackupFreshness(localStorage.getItem(backupFreshnessKey(email)));
    saveBackupFreshness(email, { ...previous, lastExport: { requestedAt, fingerprint } });
    return true;
  } catch {
    return false;
  }
}
