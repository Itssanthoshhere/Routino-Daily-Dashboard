import type { QuickLink } from "@/types/dashboard";
import { csvTextCell } from "@/lib/csv";
import { readingStatus } from "@/lib/noteOrganization";
export function savedLinksCsv(links: QuickLink[]): string {
  return [
    ["Title", "URL", "Notes", "Tags", "Status", "Reminder date", "Saved at", "Collection"],
    ...links.map((link) => [
      link.title,
      link.url,
      link.subtitle,
      (link.readingTags || []).join(", "),
      readingStatus(link),
      link.readingReminderDate || "",
      link.savedAt === undefined ? "" : new Date(link.savedAt).toISOString(),
      link.readingCollection || "",
    ]),
  ]
    .map((row) => row.map(csvTextCell).join(","))
    .join("\r\n");
}
const plain = (text: string) => text.replace(/([\\`*_{}\[\]<>#+!|])/g, "\\$1");
export function savedLinksMarkdown(links: QuickLink[]): string {
  return (
    "# Saved for Later\n\n" +
    links
      .map(
        (link) =>
          `## ${plain(link.title.replace(/[\r\n]+/g, " "))}\n\n${link.url.replace(/[\r\n]+/g, "")}\n\n${plain(link.subtitle)}\n\nTags: ${plain((link.readingTags || []).join(", "))}\nCollection: ${plain(link.readingCollection || "Unfiled")}\nStatus: ${readingStatus(link)}\nSaved: ${link.savedAt === undefined ? "Unknown" : new Date(link.savedAt).toISOString()}\nReminder: ${link.readingReminderDate || "None"}`,
      )
      .join("\n\n---\n\n") +
    "\n"
  );
}
