import type { QuickLink } from "@/types/dashboard";
/** Recognise LinkedIn by hostname, including older shortcuts saved with the generic link icon. */
export function quickLinkIconName(link: Pick<QuickLink, "url" | "iconName">) {
  try {
    const host = new URL(link.url).hostname.toLowerCase();
    if (host === "linkedin.com" || host.endsWith(".linkedin.com") || host === "lnkd.in")
      return "linkedin";
  } catch {}
  return link.iconName;
}
