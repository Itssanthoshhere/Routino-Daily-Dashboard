import { habitWeek, weeklyHabitStreak, pauseAwareStreak } from "@/lib/habitTargets";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
import type { Habit } from "@/types/dashboard";

/** Summarize recorded check-ins without treating future dates as completed. */
export function habitCheckInSummary(habit: Habit, today: string) {
  const dates = Array.from(
    new Set(habit.completedDates.filter((day) => isSubscriptionDate(day) && day <= today)),
  ).sort();
  const weekly = habit.target?.frequency === "weekly" && !isTypingHabit(habit);
  const last = dates.at(-1);
  return {
    total: dates.length,
    streak: weekly
      ? weeklyHabitStreak({ ...habit, completedDates: dates }, today)
      : pauseAwareStreak({ ...habit, completedDates: dates }, today),
    streakUnit: weekly ? "week" : "day",
    lastLabel: last
      ? new Intl.DateTimeFormat("en-GB", {
          day: "numeric",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(`${last}T12:00:00Z`))
      : null,
  };
}
/** Typing uses accumulated practice, without changing the stored habit schema. */
export const isTypingHabit = (habit: Pick<Habit, "name" | "trackingMode" | "counterStartDate">) =>
  habit.name.trim().toLowerCase() === "typing" &&
  habit.trackingMode !== "days-since" &&
  !habit.counterStartDate;
export function typingPracticeSummary(habit: Habit, now = new Date()) {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const start = `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, "0")}-${String(monday.getDate()).padStart(2, "0")}`;
  const days = Array.from(
    new Set(habit.completedDates.filter((day) => isSubscriptionDate(day) && day <= today)),
  );
  return {
    total: days.length,
    week: days.filter((day) => day >= start).length,
    today: days.includes(today),
    streak: pauseAwareStreak({ ...habit, completedDates: days }, today),
  };
}
export function habitCounter(habit: Habit, now = new Date()): string {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  if (isTypingHabit(habit)) {
    const { total } = typingPracticeSummary(habit, now);
    return `${total} practice ${total === 1 ? "day" : "days"}`;
  }
  if (habit.trackingMode !== "days-since" && habit.target?.frequency === "weekly") {
    const week = habitWeek(habit, today);
    return `${week.excused ? "Week paused" : `${week.count}/${week.required} this week`} · ${weeklyHabitStreak(habit, today)} week streak`;
  }
  const value =
    habit.pauses?.length || habit.target?.frequency === "weekdays"
      ? pauseAwareStreak(habit, today)
      : habit.streak;
  const streak = `${habit.target?.frequency === "weekdays" ? "Scheduled · " : ""}${value} ${value === 1 ? "day" : "days"} streak`;
  if (habit.trackingMode !== "days-since" && !habit.counterStartDate) return streak;
  const date =
    habit.counterStartDate ||
    [...habit.completedDates]
      .filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value))
      .sort()
      .pop();
  if (!date) return "Not recorded yet";
  const [year, month, day] = date.split("-").map(Number);
  const anchor = new Date(year, month - 1, day);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(anchor.getTime()) ||
    anchor.getFullYear() !== year ||
    anchor.getMonth() !== month - 1 ||
    anchor.getDate() !== day
  )
    return streak;
  const days = Math.max(
    0,
    Math.round(
      (Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) -
        Date.UTC(year, month - 1, day)) /
        86400000,
    ),
  );
  return `${habit.trackingMode !== "days-since" ? `${streak} · ` : ""}${days} ${days === 1 ? "day" : "days"} since ${habit.counterStartDate ? habit.name.toLowerCase() : "last done"} · ${new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }).format(new Date(year, month - 1, day))}`;
}
