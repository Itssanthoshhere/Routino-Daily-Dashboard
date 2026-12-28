import type { Task } from "@/types/dashboard";
import type { Subscription } from "@/types/subscriptions";
import { taskTags } from "@/lib/taskOrganization";
import { noteHighlightParts } from "@/lib/noteSearch";
export type SearchField = { label: string; text: string };
export const taskSearchFields = (task: Task): SearchField[] => [
  { label: "Title", text: task.title },
  { label: "Details", text: task.meta },
  { label: "Project", text: task.projectName || "" },
  { label: "Milestone", text: task.milestone || "" },
  {
    label: "Tags",
    text: taskTags(task)
      .map((t) => `#${t}`)
      .join(" "),
  },
];
export const subscriptionSearchFields = (plan: Subscription): SearchField[] => [
  { label: "Provider", text: plan.name },
  { label: "Plan", text: plan.planName || "" },
  { label: "Category", text: plan.category },
  { label: "Notes", text: plan.notes },
  ...(plan.payments || []).map((payment) => ({ label: "Payment note", text: payment.notes || "" })),
];
export function sectionSearchMatches(fields: SearchField[], query: string) {
  const q = query.trim();
  return (
    !q || fields.some((field) => noteHighlightParts(field.text, q).some((part) => part.matched))
  );
}
export function sectionSearchExcerpt(fields: SearchField[], query: string): SearchField | null {
  if (!query.trim()) return null;
  for (const field of fields) {
    const parts = noteHighlightParts(field.text, query);
    let offset = 0;
    for (const part of parts) {
      if (part.matched) {
        const start = Math.max(0, offset - 45),
          end = Math.min(field.text.length, offset + part.text.length + 90);
        return {
          label: field.label,
          text: `${start ? "…" : ""}${field.text.slice(start, end)}${end < field.text.length ? "…" : ""}`,
        };
      }
      offset += part.text.length;
    }
  }
  return null;
}
