import type { TimeAuditCategory } from "@/types/dashboard";
import { validTimeAuditCategories } from "@/lib/timeAuditPreferences";
export type AuditRuleDraft = { keyword: string; categoryId: string };
/** Add explicit phrases only. No reordering, keyword moves or event edits are implicit. */
export function buildAuditRuleBatch(categories: TimeAuditCategory[], drafts: AuditRuleDraft[]) {
  if (!drafts.length || drafts.length > 100) throw Error("Preview between 1 and 100 phrases.");
  const next = categories.map((c) => ({ ...c, keys: [...c.keys] })),
    seen = new Map<string, string>();
  for (const draft of drafts) {
    const target = next.find((c) => c.id === draft.categoryId);
    if (!target || target.id === "other" || target.name.toLowerCase() === "other")
      throw Error("Choose an existing category other than Other.");
    const raw = draft.keyword.trim(),
      keyword = target.matchMode === "exact-case" ? raw : raw.toLowerCase();
    if (!keyword || keyword.length > 200) throw Error("Each phrase must have 1–200 characters.");
    const identity = (target.matchMode === "exact-case" ? "exact:" : "normal:") + keyword;
    if (seen.has(identity) && seen.get(identity) !== target.id)
      throw Error("The same phrase has two target categories. Remove one before saving.");
    seen.set(identity, target.id);
    if (
      !target.keys.some(
        (k) => (target.matchMode === "exact-case" ? k.trim() : k.trim().toLowerCase()) === keyword,
      )
    )
      target.keys.push(keyword);
  }
  if (!validTimeAuditCategories(next))
    throw Error("This batch exceeds the saved rule limits. Reduce it before saving.");
  return next;
}
export function setAuditWholeWordRule(
  categories: TimeAuditCategory[],
  categoryId: string,
  keyword: string,
  enabled: boolean,
) {
  const target = categories.find((c) => c.id === categoryId),
    key = keyword.trim().toLowerCase();
  if (
    !target ||
    target.matchMode === "exact-case" ||
    !target.keys.some((k) => k.trim().toLowerCase() === key)
  )
    throw Error("Choose an existing normal keyword.");
  const next = categories.map((c) => {
    if (c.id !== categoryId) return c;
    const keys = (c.wholeWordKeys || []).filter((k) => k.trim().toLowerCase() !== key);
    if (enabled) keys.push(key);
    return { ...c, wholeWordKeys: keys };
  });
  if (!validTimeAuditCategories(next))
    throw Error("The matching change is invalid. Existing rules are unchanged.");
  return next;
}
