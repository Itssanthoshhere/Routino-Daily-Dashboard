import type { QuickLink } from "@/types/dashboard";
export function changeSavedCollection(links: QuickLink[], ids: string[], name: string) {
  const collection = name.trim();
  if (collection.length > 60) throw Error("Collection names can be up to 60 characters.");
  const selected = new Set(ids);
  return links.map((link) =>
    selected.has(link.id) ? { ...link, readingCollection: collection || undefined } : link,
  );
}
