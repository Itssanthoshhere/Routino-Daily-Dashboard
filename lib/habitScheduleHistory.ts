import type { Habit } from "@/types/dashboard";
import type { HabitTarget, HabitPause } from "@/lib/habitTargets";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export type HabitScheduleVersion = {
  from: string;
  recordedAt: number;
  target?: HabitTarget;
  pauses?: HabitPause[];
};
export function withHabitScheduleHistory(
  habit: Habit,
  updates: Partial<Habit>,
  today: string,
  now = Date.now(),
): Habit {
  const next = { ...habit, ...updates };
  if (JSON.stringify([habit.target, habit.pauses]) === JSON.stringify([next.target, next.pauses]))
    return next;
  const history = [...(habit.scheduleHistory || [])].filter((row) => row.from !== today);
  // Do not invent a baseline for legacy habits: recording begins at the first observed change.
  history.push({
    from: today,
    recordedAt: now,
    target: next.target
      ? { ...next.target, ...(next.target.days ? { days: [...next.target.days] } : {}) }
      : undefined,
    pauses: next.pauses?.map((p) => ({ ...p })),
  });
  return {
    ...next,
    scheduleHistory: history.sort((a, b) => a.from.localeCompare(b.from)).slice(-100),
  };
}
export function habitScheduleOn(habit: Habit, day: string) {
  const version = [...(habit.scheduleHistory || [])]
    .filter((v) => v.from <= day)
    .sort((a, b) => b.from.localeCompare(a.from))[0];
  return {
    known: !!version,
    habit: version ? { ...habit, target: version.target, pauses: version.pauses } : habit,
  };
}
export function validHabitScheduleHistory(
  value: unknown,
  validPlanning: (value: Record<string, unknown>) => boolean,
): boolean {
  return (
    value === undefined ||
    (Array.isArray(value) &&
      value.length <= 100 &&
      new Set(value.map((v) => v?.from)).size === value.length &&
      value.every(
        (v) =>
          v &&
          isSubscriptionDate(v.from) &&
          typeof v.recordedAt === "number" &&
          Number.isFinite(v.recordedAt) &&
          v.recordedAt >= 0 &&
          validPlanning({ target: v.target, pauses: v.pauses }),
      ))
  );
}
