import {
  excludedAuditCalendar,
  AUDIT_TITLE_EXCLUSIONS,
  AUDIT_CALENDAR_EXCLUSIONS,
} from "@/lib/timeAuditExclusions";
import { neon } from "@neondatabase/serverless";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { CalendarSource, HistoryPage, HistoryStore } from "@/lib/calendarHistory";
function database() {
  if (!process.env.DATABASE_URL)
    throw Error("Calendar history requires the configured PostgreSQL database.");
  return neon(process.env.DATABASE_URL);
}
export async function setupCalendarHistory() {
  const sql = database();
  const schema = await fs.readFile(
    path.join(process.cwd(), "migrations/20261208_calendar_history.sql"),
    "utf8",
  );
  // Fixed, checked-in DDL only. No request data is accepted as SQL.
  for (const statement of schema
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean))
    await sql.query(statement);
}
export async function enrollCalendarHistory(email: string, credential: string) {
  const sql = database();
  await sql`INSERT INTO routino_calendar_accounts(email,credential,catalog_scan) VALUES(${email},${credential},${randomUUID()}) ON CONFLICT(email) DO UPDATE SET credential=EXCLUDED.credential`;
}
export function calendarHistoryStore(email: string): HistoryStore {
  const sql = database();
  return {
    async catalog() {
      await sql`UPDATE routino_calendar_accounts SET catalog_complete=false,catalog_scan=${randomUUID()},catalog_page=NULL WHERE email=${email} AND catalog_complete AND catalog_checked_at<now()-interval '1 hour'`;
      const [row] =
        await sql`SELECT catalog_scan,catalog_page FROM routino_calendar_accounts WHERE email=${email} AND NOT catalog_complete`;
      return row ? { scanId: row.catalog_scan, pageToken: row.catalog_page } : null;
    },
    async commitCatalog(page, scanId, pageToken) {
      const calendars = page.items
        .filter((c) => !c.deleted && !excludedAuditCalendar(c.id, c.summary || ""))
        .map((c) => ({ id: c.id, name: c.summary || c.id }));
      const [row] =
        await sql`WITH guard AS (SELECT email FROM routino_calendar_accounts WHERE email=${email} AND NOT catalog_complete AND catalog_scan=${scanId} AND catalog_page IS NOT DISTINCT FROM ${pageToken} FOR UPDATE),
    added AS (INSERT INTO routino_calendar_sources(email,calendar_id,name,catalog_scan,scan_id)
     SELECT ${email},c.id,c.name,${scanId},${randomUUID()} FROM jsonb_to_recordset(${JSON.stringify(calendars)}::jsonb) AS c(id text,name text) WHERE EXISTS(SELECT 1 FROM guard)
     ON CONFLICT(email,calendar_id) DO UPDATE SET name=EXCLUDED.name,catalog_scan=EXCLUDED.catalog_scan,active=true),
    removed AS (UPDATE routino_calendar_sources SET active=false WHERE email=${email} AND EXISTS(SELECT 1 FROM guard) AND ${!page.nextPageToken} AND catalog_scan<>${scanId} AND NOT(calendar_id=ANY(${calendars.map((c) => c.id)}::text[])))
    UPDATE routino_calendar_accounts SET catalog_page=${page.nextPageToken || null},catalog_complete=${!page.nextPageToken},catalog_checked_at=CASE WHEN ${!page.nextPageToken} THEN now() ELSE catalog_checked_at END
    WHERE email IN(SELECT email FROM guard) RETURNING email`;
      return !!row;
    },
    async resetCatalog(scanId, pageToken) {
      await sql`UPDATE routino_calendar_accounts SET catalog_scan=${randomUUID()},catalog_page=NULL,catalog_complete=false WHERE email=${email} AND NOT catalog_complete AND catalog_scan=${scanId} AND catalog_page IS NOT DISTINCT FROM ${pageToken}`;
    },
    async claim() {
      const lease = randomUUID();
      const [row] =
        await sql`UPDATE routino_calendar_sources SET lease=${lease},lease_until=now()+interval '90 seconds' WHERE (email,calendar_id) IN
    (SELECT email,calendar_id FROM routino_calendar_sources s WHERE email=${email} AND active AND NOT EXISTS(SELECT 1 FROM unnest(${AUDIT_CALENDAR_EXCLUSIONS}::text[]) word WHERE strpos(lower(s.calendar_id||' '||s.name),word)>0) AND next_due<=now() AND (lease_until IS NULL OR lease_until<now()) ORDER BY next_due,calendar_id FOR UPDATE SKIP LOCKED LIMIT 1)
    RETURNING *`;
      return row
        ? {
            calendarId: row.calendar_id,
            name: row.name,
            revision: row.revision,
            pageToken: row.page_token,
            syncToken: row.sync_token,
            scanId: row.scan_id,
            complete: row.complete,
            lease,
          }
        : null;
    },
    async commit(source, page: HistoryPage) {
      const live = page
        .items!.filter((e) => e.status !== "cancelled" && !e.auditExcluded)
        .map((e) => ({
          id: e.id,
          payload: e,
          start: e.start?.dateTime || e.start?.date,
        }));
      const deleted = page
          .items!.filter((e) => e.status === "cancelled" || e.auditExcluded)
          .map((e) => e.id),
        done = !page.nextPageToken;
      const [row] =
        await sql`WITH guard AS(SELECT email FROM routino_calendar_sources WHERE email=${email} AND calendar_id=${source.calendarId} AND lease=${source.lease} AND revision=${source.revision} FOR UPDATE),
    written AS(INSERT INTO routino_calendar_events(email,calendar_id,event_id,payload,starts_at,scan_id)
     SELECT ${email},${source.calendarId},e.id,e.payload,e.start::timestamptz,${source.scanId} FROM jsonb_to_recordset(${JSON.stringify(live)}::jsonb) AS e(id text,payload jsonb,start text) WHERE EXISTS(SELECT 1 FROM guard)
     ON CONFLICT(email,calendar_id,event_id) DO UPDATE SET payload=EXCLUDED.payload,starts_at=EXCLUDED.starts_at,scan_id=EXCLUDED.scan_id),
    removed AS(DELETE FROM routino_calendar_events WHERE email=${email} AND calendar_id=${source.calendarId} AND EXISTS(SELECT 1 FROM guard) AND
     (event_id=ANY(${deleted}::text[]) OR payload->>'recurringEventId'=ANY(${deleted}::text[]) OR (${done && !source.syncToken} AND scan_id<>${source.scanId} AND NOT(event_id=ANY(${live.map((e) => e.id)}::text[])))))
    UPDATE routino_calendar_sources SET page_token=${page.nextPageToken || null},sync_token=${done ? page.nextSyncToken! : source.syncToken},complete=CASE WHEN ${done} THEN true ELSE complete END,
     revision=revision+1,pages=pages+1,last_checked_at=CASE WHEN ${done} THEN now() ELSE last_checked_at END,next_due=CASE WHEN ${done} THEN now()+interval '5 minutes' ELSE now() END,error=false,lease=NULL,lease_until=NULL
    WHERE email=${email} AND calendar_id=${source.calendarId} AND EXISTS(SELECT 1 FROM guard) RETURNING revision`;
      return !!row;
    },
    async reset(source) {
      await sql`UPDATE routino_calendar_sources SET scan_id=${randomUUID()},sync_token=NULL,page_token=NULL,complete=false,revision=revision+1,next_due=now(),lease=NULL,lease_until=NULL WHERE email=${email} AND calendar_id=${source.calendarId} AND lease=${source.lease} AND revision=${source.revision}`;
    },
    async fail(source) {
      await sql`UPDATE routino_calendar_sources SET error=true,next_due=now()+interval '1 minute',lease=NULL,lease_until=NULL WHERE email=${email} AND calendar_id=${source.calendarId} AND lease=${source.lease} AND revision=${source.revision}`;
    },
  };
}
export async function calendarHistoryPage(email: string, cursor?: string | null) {
  const sql = database();
  let after = ["", ""];
  if (cursor) {
    try {
      const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString());
      if (
        !Array.isArray(parsed) ||
        parsed.length !== 2 ||
        parsed.some((v) => typeof v !== "string" || v.length > 2048)
      )
        throw Error();
      after = parsed;
    } catch {
      throw Error("Invalid archive cursor.");
    }
  }
  try {
    const account = cursor
      ? { catalog_complete: false }
      : (await sql`SELECT catalog_complete FROM routino_calendar_accounts WHERE email=${email}`)[0];
    if (!account) return { enrolled: false, events: [], nextCursor: null, coverage: null };
    const rows =
      await sql`SELECT e.calendar_id,e.event_id,(e.payload - 'description' - 'location') AS payload,s.name FROM routino_calendar_events e JOIN routino_calendar_sources s USING(email,calendar_id) WHERE e.email=${email} AND s.active AND NOT EXISTS(SELECT 1 FROM unnest(${AUDIT_CALENDAR_EXCLUSIONS}::text[]) word WHERE strpos(lower(s.calendar_id||' '||s.name),word)>0) AND e.payload->'start'->>'dateTime' IS NOT NULL AND e.payload->'end'->>'dateTime' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM unnest(${AUDIT_TITLE_EXCLUSIONS}::text[]) word WHERE strpos(lower(coalesce(e.payload->>'summary','')),word)>0) AND (e.calendar_id,e.event_id)>(${after[0]},${after[1]}) ORDER BY e.calendar_id,e.event_id LIMIT 501`;
    const sources = cursor
      ? []
      : await sql`SELECT name,calendar_id,complete,pages,last_checked_at,error FROM routino_calendar_sources s WHERE email=${email} AND s.active AND NOT EXISTS(SELECT 1 FROM unnest(${AUDIT_CALENDAR_EXCLUSIONS}::text[]) word WHERE strpos(lower(s.calendar_id||' '||s.name),word)>0) ORDER BY calendar_id`;
    const totals = cursor
      ? { count: 0, earliest: null, latest: null }
      : (
          await sql`SELECT count(*)::integer AS count,min(starts_at) AS earliest,max(starts_at) AS latest FROM routino_calendar_events e JOIN routino_calendar_sources s USING(email,calendar_id) WHERE e.email=${email} AND s.active AND NOT EXISTS(SELECT 1 FROM unnest(${AUDIT_CALENDAR_EXCLUSIONS}::text[]) word WHERE strpos(lower(s.calendar_id||' '||s.name),word)>0) AND e.payload->'start'->>'dateTime' IS NOT NULL AND e.payload->'end'->>'dateTime' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM unnest(${AUDIT_TITLE_EXCLUSIONS}::text[]) word WHERE strpos(lower(coalesce(e.payload->>'summary','')),word)>0)`
        )[0];
    const selected = rows.slice(0, 500),
      last = selected.at(-1);
    return {
      enrolled: true,
      events: selected.map((row) => ({
        ...row.payload,
        id: `history:${encodeURIComponent(row.calendar_id)}:${row.event_id}`,
        calendarId: row.calendar_id,
        calendarSummary: row.name,
        source: "google",
      })),
      nextCursor:
        rows.length > 500 && last
          ? Buffer.from(JSON.stringify([last.calendar_id, last.event_id])).toString("base64url")
          : null,
      coverage: cursor
        ? null
        : {
            complete: account.catalog_complete && sources.every((s) => s.complete),
            catalogComplete: account.catalog_complete,
            count: totals.count,
            earliest: totals.earliest,
            latest: totals.latest,
            sources,
          },
    };
  } catch (error) {
    if ((error as { code?: string }).code === "42P01")
      return { enrolled: false, events: [], nextCursor: null, coverage: null };
    throw error;
  }
}
export async function historyAccounts() {
  try {
    return await database()`SELECT a.email,a.credential FROM routino_calendar_accounts a ORDER BY coalesce((SELECT min(s.next_due) FROM routino_calendar_sources s WHERE s.email=a.email AND s.active),a.created_at),a.email`;
  } catch (error) {
    if ((error as { code?: string }).code === "42P01") return [];
    throw error;
  }
}

export async function historyCredential(email: string) {
  const [row] =
    await database()`SELECT credential FROM routino_calendar_accounts WHERE email=${email}`;
  return row?.credential as string | undefined;
}

/** Content fingerprint excludes sync checkpoints, so empty provider checks stay cheap to transfer. */
export async function calendarHistoryVersion(email: string): Promise<string> {
  try {
    const [row] =
      await database()`SELECT md5(coalesce((SELECT string_agg(md5(jsonb_build_array(e.calendar_id,e.event_id,e.payload)::text),'' ORDER BY e.calendar_id,e.event_id) FROM routino_calendar_events e JOIN routino_calendar_sources s USING(email,calendar_id) WHERE e.email=${email} AND s.active),'') || coalesce((SELECT string_agg(jsonb_build_array(s.calendar_id,s.name,s.active,s.complete,s.error)::text,'' ORDER BY s.calendar_id) FROM routino_calendar_sources s WHERE s.email=${email}),'') || coalesce((SELECT catalog_complete::text FROM routino_calendar_accounts WHERE email=${email}),'not-enrolled')) AS version`;
    return row.version;
  } catch (error) {
    if ((error as { code?: string }).code === "42P01") return "not-enrolled";
    throw error;
  }
}
