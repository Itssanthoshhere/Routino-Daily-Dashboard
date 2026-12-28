import { neon } from "@neondatabase/serverless";
import fs from "node:fs/promises";
import path from "node:path";
import { AUDIT_CALENDAR_EXCLUSIONS, AUDIT_TITLE_EXCLUSIONS } from "@/lib/timeAuditExclusions";

let setup: Promise<boolean> | undefined;
function database() {
  if (!process.env.DATABASE_URL) throw new Error("Calendar history requires PostgreSQL.");
  return neon(process.env.DATABASE_URL);
}

/** Install the additive tracking schema atomically before issuing checkpoints. */
export function ensureCalendarDeltas(): Promise<boolean> {
  if (!setup)
    setup = (async () => {
      const sql = database();
      const [tables] = await sql`SELECT to_regclass('routino_calendar_accounts') AS accounts,
      to_regclass('routino_calendar_sync_state') AS state`;
      if (!tables.accounts) return false;
      if (tables.state) return true;
      const migration = await fs.readFile(
        path.join(process.cwd(), "migrations/20261228_calendar_deltas.sql"),
        "utf8",
      );
      const statements = migration
        .split("\n-- statement\n")
        .map((s) => s.trim())
        .filter(Boolean);
      await sql.transaction([
        sql`SELECT pg_advisory_xact_lock(7261281201)`,
        ...statements.map((statement) => sql.query(statement)),
      ]);
      return true;
    })().catch((error) => {
      setup = undefined;
      throw error;
    });
  // An installation may happen later when the first account is enrolled.
  return setup.then((ready) => {
    if (!ready) setup = undefined;
    return ready;
  });
}

function encodeCheckpoint(epoch: string, revision: string) {
  return Buffer.from(JSON.stringify([epoch, revision])).toString("base64url");
}
function decodeCheckpoint(token: string) {
  if (!/^[A-Za-z0-9_-]{1,200}$/.test(token)) return null;
  try {
    const value = JSON.parse(Buffer.from(token, "base64url").toString("utf8"));
    if (
      !Array.isArray(value) ||
      value.length !== 2 ||
      typeof value[0] !== "string" ||
      !/^[a-f0-9-]{36}$/.test(value[0]) ||
      typeof value[1] !== "string" ||
      !/^(0|[1-9][0-9]{0,17})$/.test(value[1])
    )
      return null;
    return { epoch: value[0] as string, revision: value[1] as string };
  } catch {
    return null;
  }
}

/** Capture before the first snapshot page. Later writes are replayed after paging. */
export async function calendarCheckpoint(email: string) {
  if (!(await ensureCalendarDeltas())) return null;
  const sql = database();
  const [row] = await sql`INSERT INTO routino_calendar_sync_state(email)
    SELECT email FROM routino_calendar_accounts WHERE email=${email}
    ON CONFLICT(email) DO UPDATE SET email=EXCLUDED.email
    RETURNING epoch::text, revision::text`;
  return row ? encodeCheckpoint(row.epoch, row.revision) : null;
}

export async function calendarHistoryCoverage(email: string) {
  const sql = database();
  const [account] =
    await sql`SELECT catalog_complete FROM routino_calendar_accounts WHERE email=${email}`;
  if (!account) return null;
  const sources = await sql`SELECT name,calendar_id,complete,pages,last_checked_at,error
    FROM routino_calendar_sources s WHERE email=${email} AND s.active
    AND NOT EXISTS(SELECT 1 FROM unnest(${AUDIT_CALENDAR_EXCLUSIONS}::text[]) word
      WHERE strpos(lower(s.calendar_id||' '||s.name),word)>0) ORDER BY calendar_id`;
  const [totals] =
    await sql`SELECT count(*)::integer AS count,min(starts_at) AS earliest,max(starts_at) AS latest
    FROM routino_calendar_events e JOIN routino_calendar_sources s USING(email,calendar_id)
    WHERE e.email=${email} AND s.active
    AND NOT EXISTS(SELECT 1 FROM unnest(${AUDIT_CALENDAR_EXCLUSIONS}::text[]) word WHERE strpos(lower(s.calendar_id||' '||s.name),word)>0)
    AND e.payload->'start'->>'dateTime' IS NOT NULL AND e.payload->'end'->>'dateTime' IS NOT NULL
    AND NOT EXISTS(SELECT 1 FROM unnest(${AUDIT_TITLE_EXCLUSIONS}::text[]) word WHERE strpos(lower(coalesce(e.payload->>'summary','')),word)>0)`;
  return {
    complete: account.catalog_complete && sources.every((s) => s.complete),
    catalogComplete: account.catalog_complete,
    count: totals.count,
    earliest: totals.earliest,
    latest: totals.latest,
    sources,
  };
}

/** Bound each changes query by the committed watermark. Missing revisions or
 * resets require a full snapshot. Each page advances only through revisions
 * actually returned, including invisible/deleted events. */
export async function calendarHistoryChanges(email: string, token: string) {
  const checkpoint = decodeCheckpoint(token);
  if (!checkpoint || !(await ensureCalendarDeltas())) return { reset: true as const };
  const sql = database();
  const [state] =
    await sql`SELECT epoch::text,revision::text FROM routino_calendar_sync_state WHERE email=${email}`;
  if (
    !state ||
    state.epoch !== checkpoint.epoch ||
    BigInt(checkpoint.revision) > BigInt(state.revision) ||
    BigInt(state.revision) - BigInt(checkpoint.revision) > BigInt(100000)
  )
    return { reset: true as const };
  const rows = await sql`WITH changes AS (
      SELECT revision,kind,calendar_id,event_id FROM routino_calendar_changes
      WHERE email=${email} AND revision>${checkpoint.revision}::bigint AND revision<=${state.revision}::bigint
      ORDER BY revision LIMIT 501
    ) SELECT c.revision::text,c.kind,c.calendar_id,c.event_id,
      CASE WHEN s.active AND e.payload->'start'->>'dateTime' IS NOT NULL
        AND e.payload->'end'->>'dateTime' IS NOT NULL
        AND NOT EXISTS(SELECT 1 FROM unnest(${AUDIT_CALENDAR_EXCLUSIONS}::text[]) word WHERE strpos(lower(s.calendar_id||' '||s.name),word)>0)
        AND NOT EXISTS(SELECT 1 FROM unnest(${AUDIT_TITLE_EXCLUSIONS}::text[]) word WHERE strpos(lower(coalesce(e.payload->>'summary','')),word)>0)
        THEN e.payload - 'description' - 'location' ELSE NULL END AS payload, s.name
      FROM changes c LEFT JOIN routino_calendar_events e ON e.email=${email}
        AND e.calendar_id=c.calendar_id AND e.event_id=c.event_id
      LEFT JOIN routino_calendar_sources s ON s.email=${email} AND s.calendar_id=c.calendar_id
      ORDER BY c.revision`;
  // Revisions are contiguous. A missing row indicates pruned/incomplete history.
  let expected = BigInt(checkpoint.revision) + BigInt(1);
  for (const row of rows) {
    if (BigInt(row.revision) !== expected++ || row.kind === "reset")
      return { reset: true as const };
  }
  if (rows.length < 501 && expected !== BigInt(state.revision) + BigInt(1))
    return { reset: true as const };
  const more = rows.length > 500;
  const selected = rows.slice(0, 500);
  const revision = more ? selected[selected.length - 1].revision : state.revision;
  const changes = selected.map((row) => {
    const id = `history:${encodeURIComponent(row.calendar_id)}:${row.event_id}`;
    return row.payload
      ? {
          id,
          event: {
            ...row.payload,
            id,
            calendarId: row.calendar_id,
            calendarSummary: row.name,
            source: "google",
          },
        }
      : { id, event: null };
  });
  return {
    reset: false as const,
    changes,
    more,
    checkpoint: encodeCheckpoint(state.epoch, revision),
    coverage: await calendarHistoryCoverage(email),
  };
}
