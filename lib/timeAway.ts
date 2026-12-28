/** Manual timestamps only; never inferred from location or calendar events. */
export type AwaySession = {
  id: string;
  kind: "away-session";
  departureAt: string;
  returnedAt?: string;
  label: string;
  calendar?: { eventId: string; snapshot: string; url: string };
};
const iso = (v: unknown): v is string =>
  typeof v === "string" && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;
export function validAwaySession(value: unknown): value is AwaySession {
  if (!value || typeof value !== "object") return false;
  const v = value as AwaySession;
  return (
    typeof v.id === "string" &&
    /^away:[a-zA-Z0-9-]{1,80}$/.test(v.id) &&
    v.kind === "away-session" &&
    iso(v.departureAt) &&
    typeof v.label === "string" &&
    v.label.length <= 120 &&
    (v.returnedAt === undefined ||
      (iso(v.returnedAt) && Date.parse(v.returnedAt) >= Date.parse(v.departureAt))) &&
    (v.calendar === undefined ||
      (v.calendar !== null &&
        typeof v.calendar === "object" &&
        typeof v.calendar.eventId === "string" &&
        /^[a-v0-9]+$/.test(v.calendar.eventId) &&
        typeof v.calendar.snapshot === "string" &&
        v.calendar.snapshot.length <= 600 &&
        safeAwayCalendarUrl(v.calendar.url)))
  );
}
export function safeAwayCalendarUrl(value: unknown): value is string {
  try {
    const u = new URL(String(value));
    return (
      u.protocol === "https:" && ["www.google.com", "calendar.google.com"].includes(u.hostname)
    );
  } catch {
    return false;
  }
}
export const awaySnapshot = (record: AwaySession) =>
  JSON.stringify([record.departureAt, record.returnedAt, record.label]);
export const awayDuration = (record: AwaySession, now = Date.now()) =>
  Math.max(
    0,
    (record.returnedAt ? Date.parse(record.returnedAt) : now) - Date.parse(record.departureAt),
  );
export function formatAwayDuration(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 3600)}h ${Math.floor(seconds / 60) % 60}m ${seconds % 60}s`;
}
export function localAwayTime(iso: string) {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19);
}
