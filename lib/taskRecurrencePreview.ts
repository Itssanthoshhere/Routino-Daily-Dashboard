import type { Task } from "@/types/dashboard";
import { isTaskRecurrence, nextTaskDueDate, type TaskRecurrence } from "@/lib/taskRecurrence";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";

/** Simulate completion without creating tasks; retain the initial anchor after month-end clamping. */
export function taskRecurrencePreview(
  dueDate: string | undefined,
  rule: TaskRecurrence | undefined,
  today: string,
): string[] {
  if (
    !dueDate ||
    !isSubscriptionDate(dueDate.slice(0, 10)) ||
    !rule ||
    !isTaskRecurrence(rule) ||
    rule.paused ||
    !isSubscriptionDate(today)
  )
    return [];
  let task: Task = {
    id: "recurrence-preview",
    title: "",
    meta: "",
    checked: false,
    priority: false,
    createdAt: 0,
    dueDate,
    recurrence: { ...rule, anchorDate: rule.anchorDate || dueDate.slice(0, 10) },
  };
  const dates: string[] = [];
  for (let i = 0; i < 5; i++) {
    let next: string | null;
    try {
      next = nextTaskDueDate(task, today);
    } catch {
      break;
    }
    if (!next || !isSubscriptionDate(next.slice(0, 10))) break;
    dates.push(next);
    task = { ...task, dueDate: next };
  }
  return dates;
}
