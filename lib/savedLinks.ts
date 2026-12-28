import { readingStatus } from "@/lib/noteOrganization";
import type { QuickLink } from "@/types/dashboard";
/** Accept external web links only; never fetch third-party content. */
export function savedLinkUrl(value: string): URL | null {
  try {
    const url = new URL(value.trim());
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
    return url;
  } catch {
    return null;
  }
}
export function savedLinkKey(value: string): string {
  const url = savedLinkUrl(value);
  if (!url) return value;
  url.hash = "";
  for (const key of Array.from(url.searchParams.keys()))
    if (/^utm_/i.test(key) || ["igsh", "igshid", "fbclid"].includes(key))
      url.searchParams.delete(key);
  url.searchParams.sort();
  return url.href.replace(/\/$/, "");
}
export function duplicateSavedLink(links: QuickLink[], url: string): QuickLink | undefined {
  return links.find((link) => savedLinkKey(link.url) === savedLinkKey(url));
}

export const savedPlatforms = [
  "Instagram",
  "YouTube",
  "LinkedIn",
  "GitHub",
  "Other links",
] as const;
export type SavedPlatform = (typeof savedPlatforms)[number];
/** Classify the parsed hostname, never text in paths or query parameters. */
export function savedLinkPlatform(value: string): SavedPlatform {
  const host = savedLinkUrl(value)?.hostname.toLowerCase() || "";
  const matches = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (matches("instagram.com")) return "Instagram";
  if (matches("youtube.com") || matches("youtu.be") || matches("youtube-nocookie.com"))
    return "YouTube";
  if (matches("linkedin.com") || matches("lnkd.in")) return "LinkedIn";
  if (matches("github.com") || matches("gist.github.com")) return "GitHub";
  return "Other links";
}

export function previewSavedLinkImport(text: string, existing: QuickLink[]) {
  const candidates = (text.match(/https?:\/\/[^\s<>"']+/gi) || []).map((value) =>
    value.replace(/[.,;!?)\]}]+$/, ""),
  );
  const seen = new Set<string>();
  return candidates.slice(0, 100).map((value) => {
    const url = savedLinkUrl(value);
    const key = savedLinkKey(value);
    const duplicate = !!duplicateSavedLink(existing, value) || seen.has(key);
    seen.add(key);
    return { url: url?.href || value, valid: !!url, duplicate };
  });
}

export type SavedLinkSort = "priority" | "newest" | "oldest";
export function compareSavedLinks(
  a: QuickLink,
  b: QuickLink,
  order: SavedLinkSort,
  legacyRead: readonly string[] = [],
): number {
  const reviewed =
    Number(readingStatus(a, legacyRead.includes(a.id)) === "read") -
    Number(readingStatus(b, legacyRead.includes(b.id)) === "read");
  if (reviewed) return reviewed;
  const pin = Number(!!b.pinned) - Number(!!a.pinned);
  if (pin) return pin;
  if (order === "priority") return Number(!!b.readingFavourite) - Number(!!a.readingFavourite);
  const left = typeof a.savedAt === "number" && Number.isFinite(a.savedAt) ? a.savedAt : undefined;
  const right = typeof b.savedAt === "number" && Number.isFinite(b.savedAt) ? b.savedAt : undefined;
  if (left === undefined || right === undefined)
    return left === undefined ? (right === undefined ? 0 : 1) : -1;
  return order === "newest" ? right - left : left - right;
}
