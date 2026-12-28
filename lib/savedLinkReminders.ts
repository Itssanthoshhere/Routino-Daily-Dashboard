import type { QuickLink } from "@/types/dashboard";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export function changeSavedLinkReminders(links: QuickLink[], ids: string[], date: string) {
  if (date && !isSubscriptionDate(date))
    throw new Error("Choose a valid reminder date, or clear the field.");
  const chosen = new Set(ids);
  return links.map((link) =>
    chosen.has(link.id) ? { ...link, readingReminderDate: date || undefined } : link,
  );
}
