import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export const opportunityStages = ["To apply", "Applied", "Interview", "Offer", "Closed"] as const;
export type OpportunityProgress = {
  stage: (typeof opportunityStages)[number];
  followUpDate?: string;
};
export function validOpportunityProgress(value: unknown): value is OpportunityProgress {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const progress = value as Record<string, unknown>;
  return (
    opportunityStages.includes(progress.stage as OpportunityProgress["stage"]) &&
    (progress.followUpDate === undefined || isSubscriptionDate(progress.followUpDate))
  );
}
