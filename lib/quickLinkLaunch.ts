import type { QuickLink } from "@/types/dashboard";
import { groupedQuickLinks } from "@/lib/quickLinkGroups";
import { savedLinkUrl } from "@/lib/savedLinks";
export function searchQuickLinks(links: QuickLink[], group: string, query: string) {
  const term = query.trim().toLowerCase();
  return groupedQuickLinks(links, group)
    .filter(
      (link) => !term || `${link.title} ${link.subtitle} ${link.url}`.toLowerCase().includes(term),
    )
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
}
/** Mirror the existing Outlook shortcut destination and reject unsafe imported URLs. */
export function quickLinkDestination(link: QuickLink): string | null {
  if (!link.available) return null;
  const target =
    link.title.trim().toLowerCase() === "outlook" || link.iconName === "outlook"
      ? "https://outlook.cloud.microsoft/mail/"
      : link.url;
  return savedLinkUrl(target)?.href || null;
}
export function quickLinkLaunchPreview(links: QuickLink[], group: string) {
  if (!group.startsWith("named:")) return [];
  const seen = new Set<string>();
  return groupedQuickLinks(links, group).flatMap((link) => {
    const url = quickLinkDestination(link);
    if (!url || seen.has(url)) return [];
    seen.add(url);
    return [{ id: link.id, title: link.title, url }];
  });
}
