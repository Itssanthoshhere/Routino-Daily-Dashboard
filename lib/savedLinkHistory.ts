import type { QuickLink } from "@/types/dashboard";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
import { isReadingLink, readingStatus } from "@/lib/noteOrganization";
export type SavedLinkReviewEvent = { at: number; status: "unread" | "reading" | "read" };
export function validSavedLinkHistory(value: unknown): value is SavedLinkReviewEvent[] {
  return (
    Array.isArray(value) &&
    value.length <= 200 &&
    value.every(
      (row) =>
        row &&
        typeof row.at === "number" &&
        Number.isFinite(row.at) &&
        row.at >= 0 &&
        ["unread", "reading", "read"].includes(row.status),
    )
  );
}
export function withSavedLinkStatus(
  link: QuickLink,
  status: SavedLinkReviewEvent["status"],
  now = Date.now(),
  legacyRead = false,
): QuickLink {
  if (readingStatus(link, legacyRead) === status) return link;
  return {
    ...link,
    readLater: true,
    readingStatus: status,
    read: status === "read",
    readingHistory: [...(link.readingHistory || []), { at: now, status }].slice(-200),
  };
}

export function weeklySavedLinks(links: QuickLink[], now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const active = links.filter(isReadingLink);
  const inWeek = (at: number | undefined) =>
    at !== undefined && Number.isFinite(at) && at >= start.getTime() && at <= now.getTime();
  return {
    saved: active.filter((link) => inWeek(link.savedAt)).length,
    reviewed: active.filter(
      (link) =>
        readingStatus(link) === "read" &&
        link.readingHistory?.some((event) => event.status === "read" && inWeek(event.at)),
    ).length,
    overdue: active.filter(
      (link) =>
        readingStatus(link) !== "read" &&
        isSubscriptionDate(link.readingReminderDate) &&
        link.readingReminderDate < today,
    ).length,
  };
}
