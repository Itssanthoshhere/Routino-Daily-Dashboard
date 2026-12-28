import type { DashboardMail, Task } from "@/types/dashboard";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export type OpportunityDraft = {
  title: string;
  source: "Gmail" | "College Outlook";
  link: string;
  deadline: string;
};
export function likelyOpportunity(mail: DashboardMail): boolean {
  const text = `${mail.subject} ${mail.snippet}`;
  return /\b(internships?|placements?|recruit(?:ing|ment|er)?|hiring|job openings?|job opportunit(?:y|ies)|campus drive|graduate roles?)\b/i.test(
    text,
  );
}
export function recentCheckInMail(mail: DashboardMail[], now = Date.now()): DashboardMail[] {
  const seen = new Set<string>();
  return mail
    .filter((item) => {
      const date = Date.parse(item.date);
      if (
        item.source === "outlook" ||
        !item.id ||
        seen.has(item.id) ||
        !Number.isFinite(date) ||
        date > now ||
        now - date > 7 * 86400000
      )
        return false;
      seen.add(item.id);
      return true;
    })
    .sort(
      (a, b) =>
        Number(likelyOpportunity(b)) - Number(likelyOpportunity(a)) ||
        Date.parse(b.date) - Date.parse(a.date),
    )
    .slice(0, 4);
}
export function opportunityLink(value: string): string {
  try {
    const url = new URL(value);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return "";
    return url.href;
  } catch {
    return "";
  }
}
export function opportunityTask(
  draft: OpportunityDraft,
): Omit<Task, "id" | "checked" | "createdAt"> {
  if (
    !draft.title.trim() ||
    draft.title.trim().length > 200 ||
    !["Gmail", "College Outlook"].includes(draft.source) ||
    !opportunityLink(draft.link) ||
    (draft.deadline && !isSubscriptionDate(draft.deadline))
  )
    throw new Error("Enter a role name, valid HTTP(S) source link and optional valid deadline.");
  return {
    title: draft.title.trim(),
    meta: `Opportunity · ${draft.source}`,
    category: "work",
    priority: false,
    tags: ["opportunity"],
    link: opportunityLink(draft.link),
    ...(draft.deadline ? { dueDate: draft.deadline } : {}),
  };
}
export function existingOpportunity(draft: OpportunityDraft, tasks: Task[]): Task | undefined {
  const normal = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();
  const link = opportunityLink(draft.link);
  const generic = [
    "https://outlook.office.com/mail/",
    "https://outlook.office.com/mail",
    "https://mail.google.com/mail/u/0/",
  ];
  return tasks.find(
    (task) =>
      (link && !generic.includes(link) && opportunityLink(task.link || "") === link) ||
      (task.tags?.includes("opportunity") &&
        normal(task.title) === normal(draft.title) &&
        task.meta === `Opportunity · ${draft.source}`),
  );
}
