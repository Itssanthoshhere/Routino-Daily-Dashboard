export type BackupVerificationRecord = {
  fileName: string;
  fileBytes: number;
  exportedAt: string | null;
  verifiedAt: string;
  sections: string[];
  counts: { add: number; remove: number; change: number; reorder: number; unchanged: number };
};

const maxRecords = 10;
const eventName = "routino:backup-verification-history";
const validSections = new Set([
  "workspacePreferences",
  "subscriptionBudgets",
  "focusRecords",
  "taskTemplates",
  "tasks",
  "customEvents",
  "quickLinks",
  "habits",
  "notes",
  "subscriptions",
  "airtel",
  "manualTrackerRecords",
  "focusMinutes",
  "soundEnabled",
]);
const snapshots = new WeakMap<
  object,
  Map<string, { raw: string | null; records: BackupVerificationRecord[] }>
>();
const count = (value: unknown) => Number.isSafeInteger(value) && Number(value) >= 0;

function key(account: string) {
  const normalized = account.trim().toLowerCase();
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < normalized.length; index++) {
    const code = normalized.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
  }
  return `routino_backup_verifications:${(first >>> 0).toString(16)}${(second >>> 0).toString(16)}`;
}

function validRecord(value: unknown): value is BackupVerificationRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  const counts = record.counts as Record<string, unknown> | null;
  return (
    typeof record.fileName === "string" &&
    record.fileName.length > 0 &&
    record.fileName.length <= 160 &&
    count(record.fileBytes) &&
    typeof record.verifiedAt === "string" &&
    Number.isFinite(Date.parse(record.verifiedAt)) &&
    (record.exportedAt === null ||
      (typeof record.exportedAt === "string" && Number.isFinite(Date.parse(record.exportedAt)))) &&
    Array.isArray(record.sections) &&
    record.sections.length <= validSections.size &&
    record.sections.every((section) => typeof section === "string" && validSections.has(section)) &&
    !!counts &&
    count(counts.add) &&
    count(counts.remove) &&
    count(counts.change) &&
    count(counts.reorder) &&
    count(counts.unchanged)
  );
}

export function readBackupVerificationHistory(
  storage: Pick<Storage, "getItem">,
  account: string,
): BackupVerificationRecord[] {
  try {
    const storageKey = key(account);
    const raw = storage.getItem(storageKey);
    let cache = snapshots.get(storage);
    if (!cache) {
      cache = new Map();
      snapshots.set(storage, cache);
    }
    const previous = cache.get(storageKey);
    if (previous?.raw === raw) return previous.records;
    const parsed: unknown = JSON.parse(raw || "[]");
    const records = Array.isArray(parsed) ? parsed.filter(validRecord).slice(0, maxRecords) : [];
    cache.set(storageKey, { raw, records });
    return records;
  } catch {
    return [];
  }
}

export function recordBackupVerification(
  storage: Pick<Storage, "getItem" | "setItem">,
  account: string,
  record: BackupVerificationRecord,
): boolean {
  if (!account.trim() || !validRecord(record)) return false;
  try {
    storage.setItem(
      key(account),
      JSON.stringify(
        [record, ...readBackupVerificationHistory(storage, account)].slice(0, maxRecords),
      ),
    );
    if (typeof window !== "undefined") window.dispatchEvent(new Event(eventName));
    return true;
  } catch {
    return false;
  }
}

export const backupVerificationHistoryEvent = eventName;
