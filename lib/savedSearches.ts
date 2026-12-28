import { amountRangeError, searchDatePresets, type SearchFilters } from "@/lib/searchFilters";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export type SavedSearch = { id: string; name: string; query: string; filters: SearchFilters };
export type SavedSearchPreference = { id: "saved-searches"; entries: SavedSearch[] };
export function validSavedSearchPreference(value: unknown): value is SavedSearchPreference {
  if (!value || typeof value !== "object") return false;
  const record = value as SavedSearchPreference;
  if (
    record.id !== "saved-searches" ||
    !Array.isArray(record.entries) ||
    record.entries.length > 20
  )
    return false;
  const ids = new Set<string>(),
    names = new Set<string>();
  return record.entries.every((entry) => {
    if (
      !entry ||
      typeof entry.id !== "string" ||
      !entry.id ||
      entry.id.length > 100 ||
      ids.has(entry.id) ||
      typeof entry.name !== "string" ||
      !entry.name.trim() ||
      entry.name.length > 60 ||
      names.has(entry.name.trim().toLowerCase()) ||
      typeof entry.query !== "string" ||
      entry.query.length > 200
    )
      return false;
    ids.add(entry.id);
    names.add(entry.name.trim().toLowerCase());
    const f = entry.filters;
    return (
      !!f &&
      (!f.datePreset ||
        searchDatePresets.includes(f.datePreset as (typeof searchDatePresets)[number])) &&
      [
        "all",
        "task",
        "event",
        "note",
        "subscription",
        "recharge",
        "saved",
        "expense",
        "document",
        "asset",
        "holding",
      ].includes(f.kind) &&
      ["all", "yes", "no"].includes(f.attachment) &&
      [f.from, f.to].every((date) => date === "" || isSubscriptionDate(date)) &&
      (!f.from || !f.to || f.from <= f.to) &&
      [f.tag, f.status].every((text) => typeof text === "string" && text.length <= 200) &&
      [f.minAmount, f.maxAmount].every(
        (text) => text === undefined || (typeof text === "string" && text.length <= 30),
      ) &&
      !amountRangeError(f)
    );
  });
}
