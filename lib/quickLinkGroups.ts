import type { QuickLink } from "@/types/dashboard";
import { overviewQuickLinks } from "@/lib/quickLinkVisibility";
export const shortcutGroupKey = (value: string | undefined) =>
  (value || "").trim().normalize("NFKC").toLowerCase();
export function quickLinkGroups(links: QuickLink[]) {
  const names = new Map<string, string>();
  for (const link of overviewQuickLinks(links)) {
    const key = shortcutGroupKey(link.shortcutGroup);
    if (key) names.set(key, link.shortcutGroup!.trim());
  }
  return Array.from(names, ([key, name]) => ({ key, name })).sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}
export function groupedQuickLinks(links: QuickLink[], group: string) {
  return overviewQuickLinks(links).filter(
    (link) =>
      group === "all" ||
      (group === "ungrouped"
        ? !shortcutGroupKey(link.shortcutGroup)
        : shortcutGroupKey(link.shortcutGroup) === group.replace(/^named:/, "")),
  );
}
