import type { UnifiedReminder } from "@/lib/unifiedReminders";
import { snoozeReminder, reminderOccurrence, type ReminderSnooze } from "@/lib/reminderSnooze";
export function bulkReminderSnooze(
  items: UnifiedReminder[],
  entries: ReminderSnooze[],
  until: string,
  now = Date.now(),
) {
  let next = entries;
  const seen = new Set<string>();
  for (const item of items) {
    const key = reminderOccurrence(item.id, item.occurrence || item.date);
    if (seen.has(key)) continue;
    seen.add(key);
    next = snoozeReminder(next, item.id, item.occurrence || item.date, until, now);
  }
  return next;
}
