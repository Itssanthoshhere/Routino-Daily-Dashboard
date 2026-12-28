import type { Task } from "@/types/dashboard";
import type { UnifiedReminder } from "@/lib/unifiedReminders";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
import { localDay, taskDueDay } from "@/lib/taskDates";
import { undoKeyedRecords } from "@/lib/undoRecords";
import {
  reminderSnoozes,
  validReminderPreference,
  type ReminderSnooze,
} from "@/lib/reminderSnooze";
import type { WorkspacePreference } from "@/lib/workspacePreferences";
export function todayQueue(items: UnifiedReminder[], tasks: Task[], today: string) {
  const rows = new Map<string, UnifiedReminder>();
  for (const item of items)
    if (
      ["task", "saved", "renewal"].includes(item.kind) &&
      isSubscriptionDate(item.date) &&
      item.date <= today
    )
      rows.set(item.id, { ...item });
  for (const task of tasks) {
    const progress = task.opportunityProgress,
      date = progress?.followUpDate;
    if (
      task.checked ||
      task.skipped ||
      !progress ||
      progress.stage === "Closed" ||
      !isSubscriptionDate(date) ||
      date > today
    )
      continue;
    const id = `task:${task.id}`,
      existing = rows.get(id);
    rows.set(id, {
      id,
      title: task.title,
      date: existing && existing.date < date ? existing.date : date,
      kind: "task",
      target: "tasks",
      taskId: task.id,
      detail: `${existing?.detail || task.meta} · Application follow-up ${date}`,
    });
  }
  return Array.from(rows.values()).sort(
    (a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id),
  );
}
export function weeklyPlanning(tasks: Task[], now = new Date()) {
  const today = localDay(now);
  // Next Monday always means the following week, including when today is Monday.
  const monday = new Date(now);
  monday.setHours(12, 0, 0, 0);
  monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7 || 7));
  const end = new Date(monday);
  end.setDate(end.getDate() + 6);
  const from = localDay(monday),
    through = localDay(end);
  const eligible = tasks.filter(
    (task) =>
      !task.checked &&
      !task.skipped &&
      (!task.dueDate ||
        (isSubscriptionDate(taskDueDay(task.dueDate)) && taskDueDay(task.dueDate)! <= through)),
  );
  return {
    today,
    from,
    through,
    carry: eligible.filter((task) => !task.dueDate || taskDueDay(task.dueDate)! < from),
    upcoming: eligible.filter((task) => !!task.dueDate && taskDueDay(task.dueDate)! >= from),
  };
}
export function planningSelectionUnchanged(current: Task[], baseline: Task[], ids: string[]) {
  return (
    ids.length > 0 &&
    ids.every((id) => {
      const before = baseline.find((task) => task.id === id),
        after = current.find((task) => task.id === id);
      return (
        before &&
        after &&
        !after.checked &&
        !after.skipped &&
        JSON.stringify(before) === JSON.stringify(after)
      );
    })
  );
}
export function undoReminderSnoozes(
  records: WorkspacePreference[],
  before: ReminderSnooze[],
  after: ReminderSnooze[],
): WorkspacePreference[] | null {
  const map = (rows: ReminderSnooze[]) => Object.fromEntries(rows.map((row) => [row.key, row]));
  const restored = undoKeyedRecords(map(reminderSnoozes(records)), map(before), map(after));
  if (!restored) return null;
  const preference = { id: "reminder-snoozes" as const, entries: Object.values(restored) };
  if (!validReminderPreference(preference)) return null;
  return [...records.filter((row) => row.id !== "reminder-snoozes"), preference];
}
