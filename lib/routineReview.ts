import type { Task } from "@/types/dashboard";
import { findTaskDuplicates } from "@/lib/taskDuplicates";
import { localDay } from "@/lib/taskDates";
const normal = (title: string) =>
  title
    .normalize("NFKC")
    .toLocaleLowerCase("en")
    .replace(/[.,!?;:'"“”‘’]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
export function routineCompletions(tasks: Task[], now = new Date()) {
  const today = localDay(now);
  return Array.from(
    new Map(
      tasks
        .filter(
          (t) =>
            t.checked &&
            !t.skipped &&
            t.activity?.some(
              (a) =>
                a.action === "Completed" &&
                Number.isFinite(a.at) &&
                a.at <= now.getTime() &&
                localDay(new Date(a.at)) === today,
            ),
        )
        .map((t) => [t.id, t]),
    ).values(),
  );
}
export function morningPriorityReview(titles: string[], tasks: Task[]) {
  const seen = new Set<string>();
  return titles
    .map((t) => t.trim())
    .filter((t) => {
      const key = normal(t);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((title) => ({ title, matches: findTaskDuplicates(title, tasks) }));
}
