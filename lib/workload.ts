import type { Task, DashboardEvent } from "@/types/dashboard";
import { localDay, taskDueDay } from "@/lib/taskDates";
import {
  bufferedFocusEvents,
  recordedTaskMinutes,
  type FocusRecord,
  type FocusPreferences,
} from "@/lib/focusWorkspace";
export function effortSummary(tasks: Task[], records: FocusRecord[]) {
  const open = tasks.filter((t) => !t.checked && !t.skipped);
  return {
    open: open.length,
    estimated: open.reduce((n, t) => n + (t.estimatedMinutes || 0), 0),
    unknown: open.filter((t) => !t.estimatedMinutes).length,
    recorded: tasks.reduce((n, t) => n + recordedTaskMinutes(records, t.id), 0),
  };
}
/** Remaining local-day window, merging overlaps and ignoring transparent/cancelled events. */
export function dailyWorkload(
  tasks: Task[],
  events: DashboardEvent[],
  preferences: FocusPreferences,
  now = new Date(),
) {
  const today = localDay(now),
    due = tasks.filter(
      (t) =>
        !t.checked &&
        !t.skipped &&
        !t.inbox &&
        (taskDueDay(t.dueDate) === today || (!t.dueDate && /\btoday\b/i.test(t.meta))),
    );
  const start = new Date(now),
    end = new Date(now);
  const [sh, sm] = preferences.start.split(":").map(Number),
    [eh, em] = preferences.end.split(":").map(Number);
  start.setHours(sh, sm, 0, 0);
  end.setHours(eh, em, 0, 0);
  start.setTime(Math.max(start.getTime(), now.getTime()));
  if (!preferences.days.includes(now.getDay()) || end <= start)
    return { ...effortSummary(due, []), freeMinutes: 0 };
  const spans = bufferedFocusEvents(events, preferences)
    .flatMap((e) => {
      const s = e.start?.dateTime
        ? Date.parse(e.start.dateTime)
        : e.start?.date
          ? new Date(e.start.date + "T00:00:00").getTime()
          : NaN;
      const f = e.end?.dateTime
        ? Date.parse(e.end.dateTime)
        : e.end?.date
          ? new Date(e.end.date + "T00:00:00").getTime()
          : NaN;
      return Number.isFinite(s) &&
        Number.isFinite(f) &&
        f > s &&
        s < end.getTime() &&
        f > start.getTime()
        ? [[Math.max(s, start.getTime()), Math.min(f, end.getTime())]]
        : [];
    })
    .sort((a, b) => a[0] - b[0]);
  let busy = 0,
    cursor = start.getTime();
  for (const [s, e] of spans) {
    busy += Math.max(0, e - Math.max(cursor, s));
    cursor = Math.max(cursor, e);
  }
  return {
    ...effortSummary(due, []),
    freeMinutes: Math.max(0, Math.floor((end.getTime() - start.getTime() - busy) / 60000)),
  };
}
