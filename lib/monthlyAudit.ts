import type { AuditedEvent } from "@/types/dashboard";
export const auditMonth = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
/** Split recorded activity at local month boundaries; exclude future/unelapsed time. */
export function monthlyAudit(events: AuditedEvent[], now: Date) {
  const months = new Map<string, Map<string, { minutes: number; ids: Set<string> }>>();
  for (const event of events) {
    let start = event.start.getTime();
    const end = Math.min(event.end.getTime(), now.getTime());
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    while (start < end) {
      const date = new Date(start),
        next = new Date(date.getFullYear(), date.getMonth() + 1, 1).getTime(),
        stop = Math.min(end, next);
      if (stop <= start) break;
      const key = auditMonth(date),
        month = months.get(key) || new Map(),
        row = month.get(event.category.id) || { minutes: 0, ids: new Set<string>() };
      row.minutes += (stop - start) / 60000;
      row.ids.add(event.id);
      month.set(event.category.id, row);
      months.set(key, month);
      start = stop;
    }
  }
  return months;
}
