import { backupSignal } from "@/lib/backupDeadline";
import { backupAttachments } from "@/lib/attachmentBackups";
import { neon } from "@neondatabase/serverless";
import {
  createExternalBackup,
  externalBackupConfigured,
  listExternalBackups,
  readExternalBackup,
} from "@/lib/externalBackups";

const validFingerprint = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

/** Monday 00:00 UTC, independent of the server's local timezone. */
function weekStart(now: number) {
  const day = new Date(now);
  day.setUTCHours(0, 0, 0, 0);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
}

async function hasVerifiedWeeklyBackup(email: string, deadline: number) {
  const start = weekStart(Date.now());
  const today = new Date().toISOString().slice(0, 10);
  const backups = await listExternalBackups(email, deadline);
  for (const backup of backups) {
    const date = /^(\d{4}-\d{2}-\d{2})\.json\.enc$/.exec(backup.id)?.[1];
    if (!date || date < start || date > today) continue;
    try {
      if (await readExternalBackup(email, backup.id, deadline)) return true;
    } catch {
      /* An invalid copy cannot satisfy this week's backup. */
    }
  }
  return false;
}

/** Return only document references for daily attachment catch-up.
 * Search values recursively, including unknown fields, as documentReferences does.
 */
async function currentDocumentPaths(sql: ReturnType<typeof neon<false, false>>, email: string) {
  const rows = await sql`SELECT DISTINCT p.value #>> '{}' AS path
    FROM routino_workspaces w
    CROSS JOIN LATERAL jsonb_path_query(w.data, 'strict $.** ? (@.type() == "string")') AS p(value)
    WHERE w.email=${email} AND (p.value #>> '{}') LIKE 'subscription-documents/%'`;
  return rows.map((row) => row.path as string);
}

/** Reuse only an authenticated snapshot whose database fingerprint matches now.
 * A changed/missing/legacy snapshot falls back to a fresh, atomically fingerprinted read.
 */
async function currentSnapshot(
  sql: ReturnType<typeof neon<false, false>>,
  email: string,
  deadline: number,
) {
  const [version] =
    await sql`SELECT encode(sha256(convert_to(data::text, 'UTF8')), 'hex') AS fingerprint
    FROM routino_workspaces WHERE email=${email} LIMIT 1`;
  if (!validFingerprint(version?.fingerprint))
    throw new Error("Workspace fingerprint unavailable.");
  const latest = (await listExternalBackups(email, deadline)).find((item) =>
    /^\d{4}-\d{2}-\d{2}\.json\.enc$/.test(item.id),
  );
  if (latest) {
    // An unreadable older copy must not prevent making a fresh weekly backup.
    try {
      const previous = await readExternalBackup(email, latest.id, deadline);
      if (previous && previous.workspaceFingerprint === version.fingerprint) {
        return { data: previous.data, fingerprint: version.fingerprint };
      }
    } catch {
      /* Fall back to the live database snapshot. */
    }
  }
  // Read the data and its fingerprint in one statement so concurrent edits
  // cannot associate an older fingerprint with a newer snapshot.
  const [current] =
    await sql`SELECT data, encode(sha256(convert_to(data::text, 'UTF8')), 'hex') AS fingerprint
    FROM routino_workspaces WHERE email=${email} LIMIT 1`;
  if (!current?.data || !validFingerprint(current.fingerprint))
    throw new Error("Workspace snapshot unavailable.");
  return {
    data: current.data as Record<string, unknown>,
    fingerprint: current.fingerprint as string,
  };
}
export async function backupExternalWorkspaces(deadline = Date.now() + 50_000) {
  if (!externalBackupConfigured()) return { configured: false, verified: 0, failed: 0 };
  if (!process.env.DATABASE_URL)
    throw new Error("External backup schedule requires the workspace database.");
  const sql = neon(process.env.DATABASE_URL, {
    fetchOptions: { signal: backupSignal(deadline, 50_000) },
  });
  const rows =
    await sql`SELECT email FROM routino_workspaces WHERE email NOT LIKE '%@example.invalid'`;
  let verified = 0,
    failed = 0,
    attachmentFailures = 0,
    deferred = 0;
  const ready: { email: string; data?: Record<string, unknown> }[] = [];
  // Give every workspace its snapshot before spending time copying attachments.
  for (const row of rows) {
    if (Date.now() >= deadline) {
      deferred++;
      continue;
    }
    try {
      // A verified manual or scheduled copy in this UTC week also satisfies
      // the schedule. Missing/failed weeks retry on the next daily cron.
      if (await hasVerifiedWeeklyBackup(row.email, deadline)) {
        verified++;
        ready.push({ email: row.email });
        continue;
      }
      const snapshot = await currentSnapshot(sql, row.email, deadline);
      await createExternalBackup(row.email, snapshot.data, {
        deadline,
        includeAttachments: false,
        workspaceFingerprint: snapshot.fingerprint,
      });
      verified++;
      ready.push({ email: row.email, data: snapshot.data });
    } catch {
      failed++;
      console.error("An encrypted external workspace backup failed.");
    }
  }
  // Check attachments for every account daily, including files added after
  // the weekly snapshot. Only reference paths leave PostgreSQL on these reads.
  for (const row of ready) {
    if (Date.now() >= deadline) {
      attachmentFailures++;
      continue;
    }
    try {
      await backupAttachments(
        row.email,
        row.data ?? (await currentDocumentPaths(sql, row.email)),
        deadline,
      );
    } catch {
      attachmentFailures++;
    }
  }
  return { configured: true, verified, failed, attachmentFailures, deferred };
}
