import type { TimeAuditCategory } from "@/types/dashboard";
export type TimeAuditPreference = {
  id: "time-audit";
  categories: TimeAuditCategory[];
  previousCategories?: TimeAuditCategory[];
  reviewSuggestionsApplied?: true;
  reviewSuggestionsV2Applied?: true;
  reviewSuggestionsV3Applied?: true;
};
export function summarizeTimeAuditChanges(before: TimeAuditCategory[], after: TimeAuditCategory[]) {
  const counts = {
    keywordsAdded: 0,
    keywordsRemoved: 0,
    renamed: 0,
    coloursChanged: 0,
    categoriesAdded: 0,
    categoriesRemoved: 0,
    matchingChanged: 0,
  };
  const previous = new Map(before.map((category) => [category.id, category]));
  const next = new Map(after.map((category) => [category.id, category]));
  for (const category of after) {
    const old = previous.get(category.id);
    if (!old) counts.categoriesAdded++;
    else {
      if (
        JSON.stringify([...(old.wholeWordKeys || [])].sort()) !==
        JSON.stringify([...(category.wholeWordKeys || [])].sort())
      )
        counts.matchingChanged++;
      if (old.name !== category.name) counts.renamed++;
      if (old.color.toLowerCase() !== category.color.toLowerCase()) counts.coloursChanged++;
    }
    const keys = new Set(old?.keys || []);
    counts.keywordsAdded += Array.from(new Set(category.keys)).filter(
      (key) => !keys.has(key),
    ).length;
  }
  for (const category of before) {
    const current = next.get(category.id);
    if (!current) counts.categoriesRemoved++;
    const keys = new Set(current?.keys || []);
    counts.keywordsRemoved += Array.from(new Set(category.keys)).filter(
      (key) => !keys.has(key),
    ).length;
  }
  const labels = [
    [counts.keywordsAdded, "keyword", "added"],
    [counts.keywordsRemoved, "keyword", "removed"],
    [counts.renamed, "category", "renamed"],
    [counts.coloursChanged, "colour", "changed"],
    [counts.categoriesAdded, "category", "added"],
    [counts.categoriesRemoved, "category", "removed"],
    [counts.matchingChanged, "matching rule", "changed"],
  ] as const;
  const parts = labels
    .filter(([count]) => count > 0)
    .map(
      ([count, noun, verb]) =>
        `${count} ${noun === "category" && count !== 1 ? "categories" : noun + (count === 1 ? "" : "s")} ${verb}`,
    );
  if (
    before.map((category) => category.id).join("\0") !==
      after.map((category) => category.id).join("\0") &&
    !counts.categoriesAdded &&
    !counts.categoriesRemoved
  )
    parts.push("Category priority reordered");
  return parts.length ? parts.join(" · ") : "No rule changes to save.";
}
export function timeAuditKeywordOverlaps(categories: TimeAuditCategory[]) {
  const matches = new Map<string, { keyword: string; categories: TimeAuditCategory[] }>();
  for (const category of categories) {
    if (category.id === "other" || category.name === "Other") continue;
    const exact = category.matchMode === "exact-case";
    for (const keyword of Array.from(
      new Set(
        category.keys.map((key) => (exact ? key.trim() : key.trim().toLowerCase())).filter(Boolean),
      ),
    )) {
      const key = JSON.stringify([exact ? "exact-case" : "keyword", keyword]);
      const match = matches.get(key) || { keyword, categories: [] };
      match.categories.push(category);
      matches.set(key, match);
    }
  }
  return Array.from(matches.values()).filter((match) => match.categories.length > 1);
}
/** Keep one account-synced undo snapshot; undo consumes it rather than toggling. */
export function nextTimeAuditPreference(
  current: TimeAuditPreference | undefined,
  categories: TimeAuditCategory[],
  undo = false,
  reviewSuggestionsApplied = false,
): TimeAuditPreference {
  if (!validTimeAuditCategories(categories)) throw new Error("Invalid category settings.");
  if (undo) {
    if (
      !current?.previousCategories ||
      JSON.stringify(current.previousCategories) !== JSON.stringify(categories)
    )
      throw new Error("Saved rules changed. Refresh before undoing.");
    return {
      id: "time-audit",
      categories: structuredClone(categories),
      ...(current.reviewSuggestionsApplied || reviewSuggestionsApplied
        ? { reviewSuggestionsApplied: true as const }
        : {}),
      ...(current.reviewSuggestionsV2Applied || reviewSuggestionsApplied
        ? { reviewSuggestionsV2Applied: true as const }
        : {}),
      ...(current.reviewSuggestionsV3Applied || reviewSuggestionsApplied
        ? { reviewSuggestionsV3Applied: true as const }
        : {}),
    };
  }
  if (current && JSON.stringify(current.categories) === JSON.stringify(categories))
    return reviewSuggestionsApplied && !current.reviewSuggestionsV3Applied
      ? {
          ...current,
          reviewSuggestionsApplied: true,
          reviewSuggestionsV2Applied: true,
          reviewSuggestionsV3Applied: true,
        }
      : current;
  return {
    id: "time-audit",
    categories: structuredClone(categories),
    ...(current ? { previousCategories: structuredClone(current.categories) } : {}),
    ...(current?.reviewSuggestionsApplied || reviewSuggestionsApplied
      ? { reviewSuggestionsApplied: true as const }
      : {}),
    ...(current?.reviewSuggestionsV2Applied || reviewSuggestionsApplied
      ? { reviewSuggestionsV2Applied: true as const }
      : {}),
    ...(current?.reviewSuggestionsV3Applied || reviewSuggestionsApplied
      ? { reviewSuggestionsV3Applied: true as const }
      : {}),
  };
}
export function validTimeAuditPreference(value: Record<string, unknown>): boolean {
  return (
    validTimeAuditCategories(value.categories) &&
    (value.reviewSuggestionsApplied === undefined || value.reviewSuggestionsApplied === true) &&
    (value.reviewSuggestionsV2Applied === undefined || value.reviewSuggestionsV2Applied === true) &&
    (value.reviewSuggestionsV3Applied === undefined || value.reviewSuggestionsV3Applied === true) &&
    (value.previousCategories === undefined || validTimeAuditCategories(value.previousCategories))
  );
}
/** Include unfinished keyword fields when saving, without altering source rules. */
export function appendTimeAuditKeywords(
  categories: TimeAuditCategory[],
  pending: Record<string, string>,
): TimeAuditCategory[] {
  return categories.map((category) => {
    const raw = (pending[category.id] || "").trim();
    const keyword = category.matchMode === "exact-case" ? raw : raw.toLowerCase();
    if (!keyword) return category;
    if (keyword.length > 200) throw new Error("Keywords must be 200 characters or fewer.");
    if (
      category.keys.some(
        (key) =>
          (category.matchMode === "exact-case" ? key.trim() : key.trim().toLowerCase()) === keyword,
      )
    )
      return category;
    if (category.keys.length >= 500)
      throw new Error(`${category.name} already has the maximum of 500 keywords.`);
    return { ...category, keys: [...category.keys, keyword] };
  });
}
export function validTimeAuditCategories(value: unknown): value is TimeAuditCategory[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 100) return false;
  const ids = new Set<string>();
  return value.every((category) => {
    if (
      !category ||
      (category.matchMode !== undefined && category.matchMode !== "exact-case") ||
      typeof category !== "object" ||
      typeof category.id !== "string" ||
      !category.id.trim() ||
      category.id.length > 100 ||
      ids.has(category.id) ||
      typeof category.name !== "string" ||
      !category.name.trim() ||
      category.name.length > 100 ||
      typeof category.color !== "string" ||
      !/^#[0-9a-f]{3}(?:[0-9a-f]{3})?$/i.test(category.color) ||
      !Array.isArray(category.keys) ||
      category.keys.length > 500 ||
      !category.keys.every(
        (key: unknown) => typeof key === "string" && !!key.trim() && key.length <= 200,
      )
    )
      return false;
    if (
      category.wholeWordKeys !== undefined &&
      (!Array.isArray(category.wholeWordKeys) ||
        category.wholeWordKeys.length > 500 ||
        !category.wholeWordKeys.every(
          (key: unknown) => typeof key === "string" && !!key.trim() && key.length <= 200,
        ))
    )
      return false;
    ids.add(category.id);
    return true;
  });
}
