import type { QuickLink } from "@/types/dashboard";
import { isSavedLinkRecord } from "@/lib/noteOrganization";
/** Quick Links contains shortcuts only, regardless of saved-link review state. */
export function overviewQuickLinks(links: QuickLink[], _legacyRead: readonly string[] = []) {
  return links.filter((link) => !isSavedLinkRecord(link));
}
/** Update shortcut records while preserving every Saved for Later record and its relative position. */
export function replaceQuickLinkShortcuts(all: QuickLink[], shortcuts: QuickLink[]) {
  const next = shortcuts.filter((link) => !isSavedLinkRecord(link));
  let index = 0;
  const merged: QuickLink[] = [];
  for (const link of all) {
    if (isSavedLinkRecord(link)) merged.push(link);
    else if (index < next.length) merged.push(next[index++]);
  }
  return [...merged, ...next.slice(index)];
}
