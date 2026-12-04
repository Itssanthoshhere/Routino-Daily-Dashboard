import { backupSignal } from "@/lib/backupDeadline";
import { backupAttachments } from "@/lib/attachmentBackups";
import { neon } from "@neondatabase/serverless";
import { createExternalBackup, externalBackupConfigured } from "@/lib/externalBackups";
export async function backupExternalWorkspaces(deadline = Date.now() + 50_000) {
  if (!externalBackupConfigured()) return { configured: false, verified: 0, failed: 0 };
  if (!process.env.DATABASE_URL) throw new Error("External backup schedule requires the workspace database.");
  const sql = neon(process.env.DATABASE_URL, { fetchOptions: { signal: backupSignal(deadline, 50_000) } });
  const rows = await sql`SELECT email, data FROM routino_workspaces WHERE email NOT LIKE '%@example.invalid'`;
  let verified = 0, failed = 0, attachmentFailures = 0, deferred = 0;
  const ready: typeof rows = [];
  // Give every workspace its snapshot before spending time copying attachments.
  for (const row of rows) {
    if (Date.now() >= deadline) { deferred++; continue; }
    try { await createExternalBackup(row.email, row.data, {deadline, includeAttachments:false}); verified++; ready.push(row); }
    catch { failed++; console.error("An encrypted external workspace backup failed."); }
  }
  for (const row of ready) {
    if (Date.now() >= deadline) { attachmentFailures++; continue; }
    try { await backupAttachments(row.email, row.data, deadline); }
    catch { attachmentFailures++; }
  }
  return { configured: true, verified, failed, attachmentFailures, deferred };
}
