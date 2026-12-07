import { isHolidayOrBirthday } from "@/lib/timeAuditExclusions";
import type { DashboardEvent } from "@/types/dashboard";
export type CalendarSource = {
  calendarId: string;
  name: string;
  revision: number;
  pageToken: string | null;
  syncToken: string | null;
  scanId: string;
  complete: boolean;
  lease: string;
};
export type GoogleHistoryEvent = DashboardEvent & {
  status?: string;
  auditExcluded?: boolean;
  recurringEventId?: string;
  updated?: string;
  originalStartTime?: { date?: string; dateTime?: string };
};
export type HistoryPage = {
  items?: GoogleHistoryEvent[];
  nextPageToken?: string;
  nextSyncToken?: string;
};
export interface HistoryStore {
  catalog(): Promise<{ pageToken: string | null; scanId: string } | null>;
  commitCatalog(
    page: {
      items: { id: string; summary?: string; deleted?: boolean }[];
      nextPageToken?: string;
    },
    scanId: string,
    pageToken: string | null,
  ): Promise<boolean>;
  resetCatalog(scanId:string,pageToken:string|null):Promise<void>;
  claim(): Promise<CalendarSource | null>;
  commit(source: CalendarSource, page: HistoryPage): Promise<boolean>;
  reset(source: CalendarSource): Promise<void>;
  fail(source: CalendarSource): Promise<void>;
}
export function historyEventsUrl(source: CalendarSource) {
  const url = new URL(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(source.calendarId)}/events`,
  );
  // No date window or orderBy: required for full-history incremental sync, including old deletions.
  url.searchParams.set("singleEvents", "true");
  url.searchParams.set("showDeleted", "true");
  url.searchParams.set("maxResults", "500");
  url.searchParams.set(
    "fields",
    "items(id,status,summary,htmlLink,start,end,colorId,recurringEventId,originalStartTime,updated),nextPageToken,nextSyncToken",
  );
  if (source.syncToken) url.searchParams.set("syncToken", source.syncToken);
  if (source.pageToken) url.searchParams.set("pageToken", source.pageToken);
  return url.href;
}
export function normalizeHistoryPage(input: HistoryPage): HistoryPage {
  if(input && input.items === undefined) input={...input,items:[]};
  if (
    !input ||
    !Array.isArray(input.items) ||
    input.items.length > 2500 ||
    (!input.nextPageToken && !input.nextSyncToken)
  )
    throw Error("Incomplete calendar page. Progress was not advanced.");
  for (const token of [input.nextPageToken, input.nextSyncToken])
    if (
      token !== undefined &&
      (typeof token !== "string" || !token || token.length > 16384)
    )
      throw Error("Invalid calendar cursor.");
  const items = new Map<string, GoogleHistoryEvent>();
  for (const event of input.items) {
    if (
      !event ||
      typeof event.id !== "string" ||
      !event.id ||
      event.id.length > 2048
    )
      throw Error("Invalid calendar event.");
    if (event.status === "cancelled") {
      items.set(event.id, { id: event.id, status: "cancelled" });
      continue;
    }
    const start = event.start?.dateTime || event.start?.date,
      end = event.end?.dateTime || event.end?.date;
    if (
      !start ||
      !end ||
      !Number.isFinite(Date.parse(start)) ||
      !Number.isFinite(Date.parse(end))
    )
      throw Error("Calendar event has no valid time.");
    if (isHolidayOrBirthday(event.summary || "", "", !event.start?.dateTime) || Date.parse(end) <= Date.parse(start)) {
      items.set(event.id, {id:event.id,auditExcluded:true});
      continue;
    }
    items.set(event.id, {
      id: event.id,
      status: event.status,
      summary: event.summary,
      
      htmlLink: event.htmlLink,
      start: event.start,
      end: event.end,
      
      colorId: event.colorId,
      recurringEventId: event.recurringEventId,
      originalStartTime: event.originalStartTime,
      updated: event.updated,
    });
  }
  return { ...input, items: Array.from(items.values()) };
}
/** Exactly one persisted page per call. A crash before commit leaves the old checkpoint. */
export async function syncHistoryPage(
  store: HistoryStore,
  fetchPage: (url: string) => Promise<Response>,
) {
  const catalog = await store.catalog();
  if (catalog) {
    const url = new URL(
      "https://www.googleapis.com/calendar/v3/users/me/calendarList",
    );
    url.searchParams.set("maxResults", "100");
    url.searchParams.set("minAccessRole", "reader");
    url.searchParams.set("fields", "items(id,summary,deleted),nextPageToken");
    if (catalog.pageToken) url.searchParams.set("pageToken", catalog.pageToken);
    const response = await fetchPage(url.href);
    if ((response.status===400||response.status===410)&&catalog.pageToken) {await store.resetCatalog(catalog.scanId,catalog.pageToken);return {worked:true,kind:"catalog-reset"};}
    if (!response.ok) throw Error("Could not refresh the calendar list.");
    const page = await response.json();
    if(page && page.items === undefined)page.items=[];
    if (
      !Array.isArray(page.items) ||
      page.items.some((item: { id?: unknown }) => typeof item.id !== "string" || !item.id || item.id.length>2048)
    )
      throw Error("Invalid calendar list.");
    return {
      worked: await store.commitCatalog(
        page,
        catalog.scanId,
        catalog.pageToken,
      ),
      kind: "catalog",
    };
  }
  const source = await store.claim();
  if (!source) return { worked: false, kind: "idle" };
  try {
    const response = await fetchPage(historyEventsUrl(source));
    if (response.status === 410 || (response.status===400 && source.pageToken)) {
      await store.reset(source);
      return { worked: true, kind: "reset" };
    }
    if (!response.ok)
      throw Error(
        "Could not read the calendar. Reconnect Google if access was removed.",
      );
    const page = normalizeHistoryPage(await response.json());
    return {
      worked: await store.commit(source, page),
      kind: source.syncToken ? "changes" : "backfill",
    };
  } catch (error) {
    await store.fail(source);
    throw error;
  }
}
