import { backupSignal, backupText } from "@/lib/backupDeadline";
import { backupAttachments } from "@/lib/attachmentBackups";
import { createHash } from "node:crypto";
import { put, list, get, del } from "@vercel/blob";
import { encryptBackup, decryptBackup, MAX_BACKUP_BYTES } from "@/lib/backupEncryption";
export function externalBackupConfigured() {
  return (
    !!process.env.WORKSPACE_BACKUP_KEY &&
    !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)
  );
}
function prefix(email: string) {
  return `workspace-backups/${createHash("sha256").update(email.trim().toLowerCase()).digest("hex")}/`;
}
export async function listExternalBackups(email: string, deadline = Date.now() + 50_000) {
  const result = await list({
    prefix: prefix(email),
    limit: 1000,
    abortSignal: backupSignal(deadline),
  });
  return result.blobs
    .map((blob) => ({
      id: blob.pathname.slice(prefix(email).length),
      date: blob.uploadedAt.toISOString(),
      size: blob.size,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}
export async function readExternalBackup(
  email: string,
  id: string,
  deadline = Date.now() + 50_000,
) {
  if (!/^\d{4}-\d{2}-\d{2}\.json\.enc$/.test(id)) throw new Error("Invalid backup identifier.");
  const result = await get(`${prefix(email)}${id}`, {
    access: "private",
    useCache: false,
    abortSignal: backupSignal(deadline),
  });
  if (!result || result.statusCode !== 200) return null;
  if (result.blob.size > MAX_BACKUP_BYTES) throw new Error("Backup exceeds the size limit.");
  const encrypted = await backupText(result.stream, deadline);
  return decryptBackup(email, encrypted, process.env.WORKSPACE_BACKUP_KEY || "");
}
export async function createExternalBackup(
  email: string,
  data: unknown,
  options: { deadline?: number; includeAttachments?: boolean; workspaceFingerprint?: string } = {},
) {
  if (!externalBackupConfigured())
    throw new Error("Encrypted external backups are not configured.");
  const deadline = options.deadline ?? Date.now() + 50_000;
  const today = new Date().toISOString().slice(0, 10),
    id = `${today}.json.enc`;
  const backups = await listExternalBackups(email, deadline);
  const exists = backups.some((item) => item.id === id);
  // Save and verify the workspace first. Attachment catch-up must never delay its snapshot.
  if (!exists) {
    const encrypted = encryptBackup(
      email,
      data,
      process.env.WORKSPACE_BACKUP_KEY!,
      options.workspaceFingerprint,
    );
    try {
      await put(`${prefix(email)}${id}`, encrypted, {
        access: "private",
        contentType: "application/octet-stream",
        addRandomSuffix: false,
        allowOverwrite: false,
        ttlDays: 30,
        abortSignal: backupSignal(deadline),
      });
    } catch (error) {
      if (!(await readExternalBackup(email, id, deadline))) throw error;
    }
  }
  if (!(await readExternalBackup(email, id, deadline)))
    throw new Error("External backup could not be verified. Existing backups were retained.");
  // Existing daily snapshots need retention cleanup too; attachment copies are never deleted here.
  const expired = backups
    .filter((item) => Date.parse(item.date) < Date.now() - 30 * 86400000)
    .map((item) => `${prefix(email)}${item.id}`);
  if (expired.length) await del(expired, { abortSignal: backupSignal(deadline) });
  const attachments =
    options.includeAttachments === false
      ? undefined
      : await backupAttachments(email, data, deadline).catch(() => ({
          verified: 0,
          created: 0,
          complete: false,
          error:
            "Attachment copying did not complete. Existing copies are retained; retry to continue.",
        }));
  return { id, created: !exists, verified: true, attachments };
}
