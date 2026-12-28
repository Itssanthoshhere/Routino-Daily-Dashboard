import type { Task, QuickLink } from "@/types/dashboard";
import type { Subscription } from "@/types/subscriptions";
import { dependencyOverview } from "@/lib/taskDependencies";
import { taskProjectGroups } from "@/lib/taskOrganization";
import { taskDueDay } from "@/lib/taskDates";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
import type { ProjectTarget } from "@/lib/projectTargets";
export function projectHealth(tasks: Task[], targets: ProjectTarget[], today: string) {
  const blocked = new Map(dependencyOverview(tasks).map((row) => [row.task.id, row]));
  return taskProjectGroups(tasks).map((group) => {
    const open = group.tasks.filter((t) => !t.checked && !t.skipped),
      overdue = open.filter(
        (t) => isSubscriptionDate(taskDueDay(t.dueDate)) && taskDueDay(t.dueDate)! < today,
      );
    const lateTargets = targets.filter(
      (target) =>
        target.project === group.key &&
        target.date < today &&
        open.some((t) => !target.milestone || t.milestone === target.milestone),
    );
    const blockedTasks = open.filter((t) => blocked.has(t.id));
    const next = open
      .filter((t) => !blocked.has(t.id))
      .sort(
        (a, b) =>
          Number(b.priority) - Number(a.priority) ||
          (taskDueDay(a.dueDate) || "9999").localeCompare(taskDueDay(b.dueDate) || "9999") ||
          a.title.localeCompare(b.title),
      );
    return { ...group, open, overdue, lateTargets, blocked: blockedTasks, next };
  });
}
export function saveReviewNote(link: QuickLink, note: string): QuickLink {
  if (note.length > 2000) throw new Error("Review note must be at most 2,000 characters.");
  return { ...link, readingReviewNote: note.trim() || undefined };
}
export type RenewalDecisionEvent = {
  id: string;
  at: string;
  renewalDate: string;
  decision: "keep" | "cancel" | "later";
  reason: string;
};
export function recordSubscriptionDecisions(
  before: Subscription[],
  after: Subscription[],
  now = new Date(),
): Subscription[] {
  return after.map((item) => {
    const previous = before.find((row) => row.id === item.id);
    if (
      !item.renewalDecision ||
      (previous &&
        previous.renewalDecision === item.renewalDecision &&
        previous.renewalDecisionDate === item.renewalDecisionDate &&
        previous.renewalDecisionReason === item.renewalDecisionReason)
    )
      return item;
    const history = previous?.decisionHistory || item.decisionHistory || [];
    if (history.length >= 200)
      throw new Error(
        "Decision history is full (200 entries). Export or review this subscription before adding decisions.",
      );
    return {
      ...item,
      decisionHistory: [
        ...history,
        {
          id: crypto.randomUUID(),
          at: now.toISOString(),
          renewalDate: item.renewalDecisionDate || item.renewalDate,
          decision: item.renewalDecision,
          reason: item.renewalDecisionReason?.trim() || "",
        },
      ],
    };
  });
}
