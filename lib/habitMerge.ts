import type { Habit } from "@/types/dashboard";
import { mergeCollection, type RecordChange } from "@/lib/collectionChanges";

/** Explicit replacements permit unchecking; unmarked legacy updates preserve known dates. */
export function mergeHabitRecords(
  existing: Habit[],
  incoming: Habit[],
  options: {
    deletedHabitIds?: string[];
    replaceHabitIds?: string[];
    replaceAllHabits?: boolean;
    change?: RecordChange;
  },
): Habit[] {
  if (options.replaceAllHabits) return incoming;
  const removed = new Set([
    ...(options.deletedHabitIds || []),
    ...(options.change?.deletedIds || []),
  ]);
  const replaced = new Set(options.replaceHabitIds || []);
  const changed = options.change
    ? new Set([...options.change.replaceIds, ...Array.from(replaced)])
    : null;
  const prior = new Map(existing.map((habit) => [habit.id, habit]));
  const selected = incoming.filter(
    (habit) => !removed.has(habit.id) && (!changed || changed.has(habit.id)),
  );
  const merged = selected.map((habit) => {
    const old = prior.get(habit.id);
    if (!old || replaced.has(habit.id)) return habit;
    return {
      ...old,
      ...habit,
      completedDates: Array.from(
        new Set([
          ...(Array.isArray(old.completedDates) ? old.completedDates : []),
          ...habit.completedDates,
        ]),
      ).sort(),
      streak: Math.max(old.streak || 0, habit.streak || 0),
    };
  });
  return mergeCollection(existing, merged, {
    replaceIds: merged.map((habit) => habit.id),
    deletedIds: Array.from(removed),
    orderIds: options.change?.orderIds,
  });
}
