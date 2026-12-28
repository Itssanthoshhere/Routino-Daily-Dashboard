import { savedPlatforms, type SavedPlatform, type SavedLinkSort } from "@/lib/savedLinks";
export type SavedLinkView = {
  platform: SavedPlatform | "all";
  status: string;
  tag: string;
  sortOrder: SavedLinkSort;
  needsReview: boolean;
  favouritesOnly: boolean;
};
export const defaultSavedLinkView: SavedLinkView = {
  platform: "all",
  status: "all",
  tag: "all",
  sortOrder: "priority",
  needsReview: false,
  favouritesOnly: false,
};
/** Persist view controls only, never search text, selections or record content. */
export function parseSavedLinkView(raw: string | null): SavedLinkView {
  try {
    const v = JSON.parse(raw || "null");
    if (
      !v ||
      !["all", ...savedPlatforms].includes(v.platform) ||
      !["all", "unread", "reading", "read"].includes(v.status) ||
      typeof v.tag !== "string" ||
      !v.tag ||
      v.tag.length > 200 ||
      !["priority", "newest", "oldest"].includes(v.sortOrder) ||
      typeof v.needsReview !== "boolean" ||
      typeof v.favouritesOnly !== "boolean"
    )
      return { ...defaultSavedLinkView };
    return {
      platform: v.platform,
      status: v.status,
      tag: v.tag,
      sortOrder: v.sortOrder,
      needsReview: v.needsReview,
      favouritesOnly: v.favouritesOnly,
    };
  } catch {
    return { ...defaultSavedLinkView };
  }
}
