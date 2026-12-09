import type { DashboardEvent, TimeAuditCategory } from "@/types/dashboard";
import { processEventForAudit } from "@/lib/timeAudit";
export type AuditCorrection = { eventKey: string; categoryId: string };
export type AuditGoal = {
  categoryId: string;
  minutes: number;
  kind: "minimum" | "maximum";
};
export type TimeAuditToolsPreference = {
  id: "time-audit-tools";
  corrections: AuditCorrection[];
  goals: AuditGoal[];
};
export const emptyAuditTools: TimeAuditToolsPreference = {
  id: "time-audit-tools",
  corrections: [],
  goals: [],
};
export function auditEventKey(event: DashboardEvent) {
  return JSON.stringify([
    event.source || "custom",
    event.calendarId || "",
    event.id,
  ]);
}
export function validTimeAuditTools(value: Record<string, unknown>): boolean {
  const id = (v: unknown) =>
    typeof v === "string" && v.trim().length > 0 && v.length <= 100;
  if (
    value.id !== "time-audit-tools" ||
    !Array.isArray(value.corrections) ||
    value.corrections.length > 2000 ||
    !Array.isArray(value.goals) ||
    value.goals.length > 100
  )
    return false;
  const events = new Set(),
    categories = new Set();
  return (
    value.corrections.every((c) => {
      if (
        !c ||
        typeof c.eventKey !== "string" ||
        c.eventKey.length > 1000 ||
        !id(c.categoryId) ||
        events.has(c.eventKey)
      )
        return false;
      try {
        const key = JSON.parse(c.eventKey);
        if (
          !Array.isArray(key) ||
          key.length !== 3 ||
          !key.every((v) => typeof v === "string") ||
          !["google", "outlook", "custom"].includes(key[0]) ||
          !key[2]
        )
          return false;
      } catch {
        return false;
      }
      events.add(c.eventKey);
      return true;
    }) &&
    value.goals.every((g) => {
      if (
        !g ||
        !id(g.categoryId) ||
        categories.has(g.categoryId) ||
        !Number.isInteger(g.minutes) ||
        g.minutes < 1 ||
        g.minutes > 10080 ||
        !["minimum", "maximum"].includes(g.kind)
      )
        return false;
      categories.add(g.categoryId);
      return true;
    })
  );
}
/** View-only annotation. Never send this clone to a provider or overwrite source events. */
export function correctedAuditEvents(
  events: DashboardEvent[],
  tools: TimeAuditToolsPreference,
  categories: TimeAuditCategory[],
) {
  const allowed = new Set(categories.map((c) => c.id)),
    corrections = new Map(
      tools.corrections.map((c) => [c.eventKey, c.categoryId]),
    );
  return events.map((event) => {
    const categoryId = corrections.get(auditEventKey(event));
    return {
      ...event,
      auditCategoryId:
        categoryId && allowed.has(categoryId) ? categoryId : undefined,
    };
  });
}
export function setAuditCorrection(
  tools: TimeAuditToolsPreference,
  event: DashboardEvent,
  categoryId: string | null,
) {
  if (!event.id) throw Error("This event has no stable identifier.");
  const eventKey = auditEventKey(event),
    corrections = tools.corrections.filter((c) => c.eventKey !== eventKey);
  if (categoryId) corrections.push({ eventKey, categoryId });
  const next = { ...tools, corrections };
  if (!validTimeAuditTools(next))
    throw Error("Too many corrections or invalid category.");
  return next;
}
export function auditReviewRows(
  events: DashboardEvent[],
  categories: TimeAuditCategory[],
  now: Date,
) {
  const seen = new Set<string>();
  return events
    .flatMap((event) => {
      const key = auditEventKey(event);
      if (seen.has(key)) return [];
      seen.add(key);
      const row = processEventForAudit(event, categories);
      if (
        !row ||
        !Number.isFinite(row.start.getTime()) ||
        !Number.isFinite(row.end.getTime()) ||
        row.start >= now
      )
        return [];
      const minutes = Math.max(
        0,
        (Math.min(row.end.getTime(), now.getTime()) - row.start.getTime()) /
          60000,
      );
      return minutes ? [{ event, key, row, minutes }] : [];
    })
    .sort((a, b) => b.row.start.getTime() - a.row.start.getTime());
}
export function auditRuleImpact(
  events: DashboardEvent[],
  before: TimeAuditCategory[],
  after: TimeAuditCategory[],
  now: Date,
) {
  const changed = auditReviewRows(events, before, now).flatMap((item) => {
    const next = processEventForAudit(item.event, after);
    return next && next.category.id !== item.row.category.id
      ? [{ ...item, to: next.category }]
      : [];
  });
  return {
    changed,
    minutes: changed.reduce((sum, item) => sum + item.minutes, 0),
  };
}
export function auditWeekProgress(
  events: DashboardEvent[],
  categories: TimeAuditCategory[],
  now: Date,
) {
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - ((from.getDay() + 6) % 7));
  const minutes = new Map<string, number>();
  for (const item of auditReviewRows(events, categories, now)) {
    const elapsed =
      (Math.min(item.row.end.getTime(), now.getTime()) -
        Math.max(item.row.start.getTime(), from.getTime())) /
      60000;
    if (elapsed > 0)
      minutes.set(
        item.row.category.id,
        (minutes.get(item.row.category.id) || 0) + elapsed,
      );
  }
  return { from, minutes };
}
