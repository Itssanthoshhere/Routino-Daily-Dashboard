import type { Task } from "@/types/dashboard";
import type { ProjectTarget } from "@/lib/projectTargets";
import { taskProjectGroups } from "@/lib/taskOrganization";
export function upcomingProjectTargets(
  tasks: Task[],
  entries: ProjectTarget[],
  today: string,
  period: string,
  includeCompleted: boolean,
) {
  const groups = taskProjectGroups(tasks),
    next = new Date(`${today}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 6);
  const end = next.toISOString().slice(0, 10);
  return entries
    .map((e) => {
      const group = groups.find((g) => g.key === e.project);
      const milestone = group?.milestones.find((m) => m.name === e.milestone);
      const found = !!group && (!e.milestone || !!milestone);
      const complete = e.milestone
        ? !!milestone && milestone.completed === milestone.total
        : !!group && group.completed === group.tasks.length;
      return { ...e, group, found, complete };
    })
    .filter(
      (e) =>
        (includeCompleted || !e.complete) &&
        (period === "all" ||
          (period === "overdue" ? e.date < today : e.date >= today && e.date <= end)),
    )
    .sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        a.project.localeCompare(b.project) ||
        a.milestone.localeCompare(b.milestone),
    );
}
