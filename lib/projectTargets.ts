import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export type ProjectTarget = { project: string; milestone: string; date: string };
export type ProjectTargetsPreference = { id: "project-targets"; entries: ProjectTarget[] };
export function validProjectTargets(value: unknown): value is ProjectTargetsPreference {
  if (!value || typeof value !== "object") return false;
  const v = value as ProjectTargetsPreference;
  return (
    v.id === "project-targets" &&
    Array.isArray(v.entries) &&
    v.entries.length <= 500 &&
    new Set(v.entries.map((e) => JSON.stringify([e?.project, e?.milestone]))).size ===
      v.entries.length &&
    v.entries.every(
      (e) =>
        e &&
        typeof e.project === "string" &&
        e.project.length > 0 &&
        e.project.length <= 100 &&
        e.project === e.project.trim().normalize("NFKC").toLowerCase() &&
        typeof e.milestone === "string" &&
        e.milestone.length <= 100 &&
        e.milestone === e.milestone.trim() &&
        isSubscriptionDate(e.date),
    )
  );
}
