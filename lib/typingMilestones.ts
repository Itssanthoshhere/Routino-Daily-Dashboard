import type { Habit } from "@/types/dashboard";
import type { TypingSource } from "@/lib/typingPractice";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
const thresholds = [10, 25, 50, 100, 250, 500, 1000];
export function typingMilestones(habit: Habit, today: string, source: TypingSource) {
  const days = Array.from(
    new Set(habit.completedDates.filter((day) => isSubscriptionDate(day) && day <= today)),
  ).sort();
  const earned = thresholds
    .filter((target) => days.length >= target)
    .map((target) => ({ target, date: days[target - 1] }));
  const next = thresholds.find((target) => days.length < target);
  const best = (habit.typingSessions || [])
    .filter(
      (row) =>
        row.source === source &&
        isSubscriptionDate(row.date) &&
        row.date <= today &&
        typeof row.wpm === "number" &&
        Number.isFinite(row.wpm) &&
        row.wpm >= 0,
    )
    .sort((a, b) => b.wpm! - a.wpm! || a.date.localeCompare(b.date) || a.id.localeCompare(b.id))[0];
  return {
    days: days.length,
    earned,
    next,
    remaining: next === undefined ? null : next - days.length,
    best: best ? { wpm: best.wpm!, date: best.date, source: best.source } : null,
  };
}
