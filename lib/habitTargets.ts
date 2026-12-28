import { validHabitScheduleHistory } from "@/lib/habitScheduleHistory";
import type { Habit } from "@/types/dashboard";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export type HabitPause = { id: string; start: string; end?: string; reason: string };
export type HabitTarget = {
  frequency: "daily" | "weekly" | "weekdays";
  count: number;
  days?: number[];
};
export function validHabitPlanning(value: Record<string, unknown>) {
  const target = value.target as HabitTarget | undefined;
  if (
    target !== undefined &&
    (!target ||
      !["daily", "weekly", "weekdays"].includes(target.frequency) ||
      !Number.isInteger(target.count) ||
      target.count < 1 ||
      target.count > (target.frequency === "daily" ? 1 : 7))
  )
    return false;
  if (
    target?.frequency === "weekdays" &&
    (!Array.isArray(target.days) ||
      !target.days.length ||
      new Set(target.days).size !== target.days.length ||
      !target.days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) ||
      target.count !== target.days.length)
  )
    return false;
  const pauses = value.pauses as HabitPause[] | undefined;
  if (
    pauses !== undefined &&
    (!Array.isArray(pauses) ||
      pauses.length > 200 ||
      new Set(pauses.map((p) => p?.id)).size !== pauses.length ||
      !pauses.every(
        (p) =>
          p &&
          typeof p.id === "string" &&
          !!p.id &&
          isSubscriptionDate(p.start) &&
          (p.end === undefined || (isSubscriptionDate(p.end) && p.end >= p.start)) &&
          typeof p.reason === "string" &&
          p.reason.length <= 200,
      ))
  )
    return false;
  const notes = value.completionNotes;
  return (
    validHabitScheduleHistory(value.scheduleHistory, validHabitPlanning) &&
    (notes === undefined ||
      (!!notes &&
        typeof notes === "object" &&
        !Array.isArray(notes) &&
        Object.entries(notes).length <= 2000 &&
        Object.entries(notes).every(
          ([date, text]) =>
            isSubscriptionDate(date) && typeof text === "string" && text.length <= 2000,
        )))
  );
}
export function habitPaused(habit: Pick<Habit, "pauses">, date: string) {
  return !!habit.pauses?.some((p) => p.start <= date && (!p.end || p.end >= date));
}
export function habitScheduled(habit: Pick<Habit, "target">, date: string) {
  return (
    habit.target?.frequency !== "weekdays" ||
    !!habit.target.days?.includes(new Date(`${date}T12:00:00Z`).getUTCDay())
  );
}
export function habitActive(habit: Pick<Habit, "target" | "pauses">, date: string) {
  return habitScheduled(habit, date) && !habitPaused(habit, date);
}
const shift = (day: string, offset: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + offset);
  return d.toISOString().slice(0, 10);
};
export function pauseAwareStreak(habit: Habit, today: string) {
  const dates = new Set(habit.completedDates);
  const earliest = Array.from(dates).sort()[0];
  if (!earliest) return 0;
  let day = today;
  if (!dates.has(day) && habitActive(habit, day)) day = shift(day, -1);
  let count = 0;
  for (let n = 0; n < 73050 && day >= earliest; n++, day = shift(day, -1)) {
    if (!habitActive(habit, day)) continue;
    if (!dates.has(day)) break;
    count++;
  }
  return count;
}
export function habitWeek(habit: Habit, today: string) {
  const d = new Date(`${today}T12:00:00Z`);
  const start = shift(today, -((d.getUTCDay() + 6) % 7));
  const days = Array.from({ length: 7 }, (_, i) => shift(start, i));
  const active = days.filter((day) => habitActive(habit, day));
  const required = Math.min(
    habit.target?.frequency === "weekly" ? habit.target.count : 7,
    active.length,
  );
  const count = new Set(
    habit.completedDates.filter(
      (day) => day >= start && day <= days[6] && day <= today && habitActive(habit, day),
    ),
  ).size;
  return {
    start,
    end: days[6],
    count,
    required,
    excused: required === 0,
    met: required > 0 && count >= required,
  };
}
export function weeklyHabitStreak(habit: Habit, today: string) {
  let cursor = today,
    count = 0;
  const earliest = [...habit.completedDates].sort()[0];
  if (!earliest) return 0;
  let current = true;
  for (let i = 0; i < 10436; i++) {
    const week = habitWeek(habit, cursor);
    if (week.end < earliest) break;
    if (!week.excused) {
      if (week.met) count++;
      else if (!current) break;
    }
    current = false;
    cursor = shift(week.start, -1);
  }
  return count;
}
