import type { QuickLink } from '@/types/dashboard';
/** Accept external web links only; never fetch third-party content. */
export function savedLinkUrl(value: string): URL | null {
  try {
    const url = new URL(value.trim());
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    return url;
  } catch { return null; }
}
export function savedLinkKey(value: string): string {
  const url = savedLinkUrl(value);
  if (!url) return value;
  url.hash = '';
  for (const key of Array.from(url.searchParams.keys())) if (/^utm_/i.test(key) || ['igsh','igshid','fbclid'].includes(key)) url.searchParams.delete(key);
  url.searchParams.sort();
  return url.href.replace(/\/$/, '');
}
export function duplicateSavedLink(links: QuickLink[], url: string): QuickLink | undefined {
  return links.find(link => savedLinkKey(link.url) === savedLinkKey(url));
}
