import type { DashboardEvent, Task } from "@/types/dashboard";
import type { Subscription } from "@/types/subscriptions";
import { validFocusRecord, type FocusRecord } from "@/lib/focusWorkspace";
import { eventOverlapsLocalDay } from "@/lib/meeting";
import { calendarStart, localDay, taskDueDay } from "@/lib/taskDates";
import { renewalQueue } from "@/lib/subscriptionPlanning";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";

/** A read-only view of recorded history, using this device's local calendar day. */
export function dailyReview(
  tasks: Task[],
  focus: FocusRecord[],
  events: DashboardEvent[],
  subscriptions: Subscription[],
  now = new Date(),
) {
  const today = localDay(now),
    next = new Date(now);
  next.setDate(next.getDate() + 1);
  const tomorrow = localDay(next);
  const completed = tasks.filter(
    (task) =>
      task.checked &&
      !task.skipped &&
      task.activity?.some(
        (entry) =>
          entry.action === "Completed" &&
          Number.isFinite(entry.at) &&
          entry.at <= now.getTime() &&
          localDay(new Date(entry.at)) === today,
      ),
  );
  const overdue = tasks
    .filter((task) => {
      const due = taskDueDay(task.dueDate);
      return !task.checked && !task.skipped && due && isSubscriptionDate(due) && due < today;
    })
    .sort((a, b) => taskDueDay(a.dueDate)!.localeCompare(taskDueDay(b.dueDate)!));
  const sessions = focus.filter(
    (record) =>
      record.kind === "session" &&
      validFocusRecord(record) &&
      Date.parse(record.completedAt) <= now.getTime() &&
      localDay(new Date(record.completedAt)) === today,
  );
  const minutes = sessions.reduce(
    (sum, record) => sum + (record.kind === "session" ? record.minutes : 0),
    0,
  );
  const tomorrowEvents = Array.from(
    new Map(
      events
        .filter((event) => eventOverlapsLocalDay(event, tomorrow))
        .map((event) => [`${event.calendarId || event.source || "custom"}:${event.id}`, event]),
    ).values(),
  ).sort(
    (a, b) => (calendarStart(a.start)?.getTime() || 0) - (calendarStart(b.start)?.getTime() || 0),
  );
  const decisions = renewalQueue(subscriptions, today).filter(
    ({ subscription: s }) =>
      s.renewalDecisionDate !== s.renewalDate ||
      !s.renewalDecision ||
      s.renewalDecision === "later",
  );
  return {
    today,
    tomorrow,
    completed,
    overdue,
    minutes,
    sessions: sessions.length,
    tomorrowEvents,
    decisions,
  };
}
