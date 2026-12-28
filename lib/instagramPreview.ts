import { savedLinkUrl } from "@/lib/savedLinks";
/** Only canonical Instagram post/reel paths become third-party frames; tracking is not forwarded. */
export function instagramPreview(value: string): { postUrl: string; embedUrl: string } | null {
  const url = savedLinkUrl(value);
  if (
    !url ||
    !["instagram.com", "www.instagram.com", "m.instagram.com"].includes(url.hostname.toLowerCase())
  )
    return null;
  const match = url.pathname.match(/^\/(p|reel)\/([A-Za-z0-9_-]{1,64})\/?$/);
  if (!match) return null;
  const postUrl = `https://www.instagram.com/${match[1]}/${match[2]}/`;
  return { postUrl, embedUrl: `${postUrl}embed/captioned/` };
}
