import type { AuditedEvent } from "@/types/dashboard";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export type AuditPeriod = { from: string; to: string };
export function auditPeriodBounds(period: AuditPeriod) {
  if (!isSubscriptionDate(period.from) || !isSubscriptionDate(period.to) || period.from > period.to)
    throw Error("Choose valid From / To dates, with From no later than To.");
  const start = new Date(period.from + "T00:00:00"),
    end = new Date(period.to + "T00:00:00");
  end.setDate(end.getDate() + 1);
  const days =
    Math.round(
      (Date.parse(period.to + "T12:00:00Z") - Date.parse(period.from + "T12:00:00Z")) / 86400000,
    ) + 1;
  return { start, end, days };
}
export function summarizeAuditPeriod(events: AuditedEvent[], period: AuditPeriod, now: Date) {
  const bounds = auditPeriodBounds(period),
    rows = new Map<string, { minutes: number; count: number }>();
  for (const event of events) {
    const milliseconds =
      Math.min(event.end.getTime(), bounds.end.getTime(), now.getTime()) -
      Math.max(event.start.getTime(), bounds.start.getTime());
    if (!Number.isFinite(milliseconds) || milliseconds <= 0) continue;
    const row = rows.get(event.category.id) || { minutes: 0, count: 0 };
    row.minutes += milliseconds / 60000;
    row.count++;
    rows.set(event.category.id, row);
  }
  return {
    rows,
    days: bounds.days,
    total: Array.from(rows.values()).reduce((n, row) => n + row.minutes, 0),
  };
}
