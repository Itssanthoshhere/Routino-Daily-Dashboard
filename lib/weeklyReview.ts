import type { Task, Habit } from "@/types/dashboard";
import type { Subscription } from "@/types/subscriptions";
import { validFocusRecord, type FocusRecord, type FocusSession } from "@/lib/focusWorkspace";
import { localDay, taskDueDay } from "@/lib/taskDates";
import { habitActive, habitPaused, habitWeek } from "@/lib/habitTargets";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";

/** Read-only week-to-date summary. Calendar-day arithmetic preserves local DST boundaries. */
export function weeklyReview(
  tasks: Task[],
  focus: FocusRecord[],
  habits: Habit[],
  subscriptions: Subscription[],
  now = new Date(),
) {
  const today = localDay(now);
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const start = localDay(monday),
    next = new Date(now);
  next.setDate(next.getDate() + 6);
  const renewalEnd = localDay(next);
  const completed = Array.from(
    new Map(
      tasks
        .filter(
          (task) =>
            task.checked &&
            !task.skipped &&
            task.activity?.some(
              (entry) =>
                entry.action === "Completed" &&
                Number.isFinite(entry.at) &&
                entry.at >= monday.getTime() &&
                entry.at <= now.getTime(),
            ),
        )
        .map((task) => [task.id, task]),
    ).values(),
  );
  const sessions = Array.from(
    new Map(
      focus
        .filter(
          (r): r is FocusSession =>
            r.kind === "session" &&
            validFocusRecord(r) &&
            Date.parse(r.completedAt) >= monday.getTime() &&
            Date.parse(r.completedAt) <= now.getTime(),
        )
        .map((r) => [r.id, r]),
    ).values(),
  );
  const minutes = sessions.reduce((sum, r) => sum + r.minutes, 0);
  const priorities = tasks
    .filter((task) => {
      const due = taskDueDay(task.dueDate);
      return (
        !task.checked &&
        !task.skipped &&
        (task.priority || (!!due && isSubscriptionDate(due) && due <= today))
      );
    })
    .sort((a, b) => {
      const dueA = taskDueDay(a.dueDate),
        dueB = taskDueDay(b.dueDate);
      const overdueA = !!dueA && isSubscriptionDate(dueA) && dueA < today,
        overdueB = !!dueB && isSubscriptionDate(dueB) && dueB < today;
      return (
        Number(overdueB) - Number(overdueA) ||
        Number(b.priority) - Number(a.priority) ||
        (dueA || "9999").localeCompare(dueB || "9999") ||
        a.title.localeCompare(b.title)
      );
    });
  const habitProgress = habits
    .filter((habit) => !habit.archived && habit.trackingMode !== "days-since")
    .map((habit) => {
      const week = habitWeek(habit, today);
      const days = Array.from({ length: ((now.getDay() + 6) % 7) + 1 }, (_, i) => {
        const d = new Date(monday);
        d.setDate(d.getDate() + i);
        return localDay(d);
      });
      const active = days.filter((day) => habitActive(habit, day));
      const count = new Set(
        habit.completedDates.filter((day) => isSubscriptionDate(day) && active.includes(day)),
      ).size;
      const weekly = habit.target?.frequency === "weekly";
      return {
        habit,
        count,
        required: weekly ? week.required : active.length,
        weekly,
        paused: weekly ? week.excused : active.length === 0,
      };
    });
  const renewals = subscriptions
    .filter(
      (s) =>
        s.status === "active" &&
        ["monthly", "quarterly", "yearly"].includes(s.cycle) &&
        !!s.renewalDate &&
        isSubscriptionDate(s.renewalDate) &&
        s.renewalDate >= today &&
        s.renewalDate <= renewalEnd,
    )
    .sort((a, b) => a.renewalDate.localeCompare(b.renewalDate) || a.name.localeCompare(b.name));
  return {
    start,
    today,
    renewalEnd,
    completed,
    priorities,
    sessions: sessions.length,
    minutes,
    habitProgress,
    checkIns: habitProgress.reduce((sum, row) => sum + row.count, 0),
    renewals,
  };
}
