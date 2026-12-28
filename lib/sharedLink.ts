import { savedLinkUrl } from "@/lib/savedLinks";
export type SharedLinkDraft = { url: string; title: string; notes: string };
/** Validate received text without requesting the linked website. */
export function sharedLinkDraft(value: {
  url?: string;
  text?: string;
  title?: string;
}): SharedLinkDraft | null {
  const text = (value.text || "").slice(0, 6000),
    candidate =
      value.url?.trim() || text.match(/https?:\/\/[^\s<>]+/i)?.[0]?.replace(/[.,;)]+$/, "");
  const url = candidate && savedLinkUrl(candidate);
  if (!url) return null;
  return {
    url: url.href,
    title: (value.title || "").trim().slice(0, 200),
    notes: text
      .replace(candidate || "", "")
      .trim()
      .slice(0, 2000),
  };
}
