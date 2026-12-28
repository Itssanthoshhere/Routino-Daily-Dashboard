import type { QuickLink } from "@/types/dashboard";
import { isReadingLink, readingStatus } from "@/lib/noteOrganization";
import { savedLinkUrl } from "@/lib/savedLinks";
/** Oldest eligible saved item; explicit reminders in the future always win. */
export function dailySavedCandidate(
  links: QuickLink[],
  today: string,
  legacyRead: readonly string[] = [],
) {
  const cutoff = Date.parse(today + "T00:00:00") - 7 * 86400000;
  return links
    .filter(
      (link) =>
        isReadingLink(link) &&
        readingStatus(link, legacyRead.includes(link.id)) !== "read" &&
        link.available &&
        savedLinkUrl(link.url) &&
        typeof link.savedAt === "number" &&
        Number.isFinite(link.savedAt) &&
        link.savedAt <= cutoff &&
        (!link.readingReminderDate || link.readingReminderDate <= today),
    )
    .sort((a, b) => a.savedAt! - b.savedAt! || a.id.localeCompare(b.id))[0];
}
