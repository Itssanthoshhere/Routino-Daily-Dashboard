import type { Task } from "@/types/dashboard";
import type { FocusSession } from "@/lib/focusWorkspace";
import { localDay } from "@/lib/taskDates";
export function focusInsightGroups(
  rows: FocusSession[],
  tasks: Task[],
  group: "task" | "project" | "month",
) {
  const current = new Map(tasks.map((t) => [t.id, t])),
    groups = new Map<string, { key: string; label: string; minutes: number; sessions: number }>();
  for (const row of rows) {
    const task = row.taskId ? current.get(row.taskId) : undefined;
    const label =
      group === "month"
        ? localDay(new Date(row.completedAt)).slice(0, 7)
        : group === "project"
          ? task?.projectName?.trim() || "No current project"
          : row.taskTitle || "Unassigned focus";
    const key =
      group === "task"
        ? JSON.stringify(row.taskId ? ["task", row.taskId] : ["unassigned", row.taskTitle])
        : group === "project"
          ? JSON.stringify(
              task?.projectName?.trim()
                ? ["project", label.normalize("NFKC").toLowerCase()]
                : ["no-project"],
            )
          : label;
    const entry = groups.get(key) || { key, label, minutes: 0, sessions: 0 };
    entry.minutes += row.minutes;
    entry.sessions++;
    groups.set(key, entry);
  }
  return Array.from(groups.values()).sort((a, b) =>
    group === "month"
      ? b.key.localeCompare(a.key)
      : b.minutes - a.minutes || a.label.localeCompare(b.label),
  );
}
