export type SearchFilters = {
  kind: string;
  from: string;
  to: string;
  tag: string;
  status: string;
  attachment: string;
  datePreset?: string;
  minAmount?: string;
  maxAmount?: string;
};
export const emptySearchFilters: SearchFilters = {
  kind: "all",
  from: "",
  to: "",
  tag: "",
  status: "",
  attachment: "all",
  minAmount: "",
  maxAmount: "",
};
export const hasSearchFilters = (filters: SearchFilters) =>
  Object.keys(filters).some(
    (key) =>
      (filters[key as keyof SearchFilters] || "") !==
      (emptySearchFilters[key as keyof SearchFilters] || ""),
  );
export function amountRangeError(filters: SearchFilters): string | null {
  const valid = (text: string | undefined) =>
    !text ||
    (text.trim() !== "" &&
      Number.isFinite(Number(text)) &&
      Number(text) >= 0 &&
      Number(text) <= 1e12);
  if (!valid(filters.minAmount) || !valid(filters.maxAmount))
    return "Enter non-negative amounts up to 1 trillion.";
  if (
    filters.minAmount &&
    filters.maxAmount &&
    Number(filters.minAmount) > Number(filters.maxAmount)
  )
    return "Maximum amount must be at least the minimum.";
  return null;
}
export const searchDatePresets = [
  "this-month",
  "last-month",
  "this-year",
  "today",
  "overdue",
  "next-week",
] as const;
/** Resolve calendar ranges in the browser's local timezone; saved presets stay relative. */
export function resolveSearchDates(filters: SearchFilters, now = new Date()): SearchFilters {
  if (!searchDatePresets.includes(filters.datePreset as (typeof searchDatePresets)[number]))
    return filters;
  if (filters.datePreset === "today")
    return { ...filters, from: searchDate(now.getTime()), to: searchDate(now.getTime()) };
  if (filters.datePreset === "overdue") {
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    return { ...filters, from: "", to: searchDate(yesterday.getTime()) };
  }
  if (filters.datePreset === "next-week") {
    const monday = new Date(now);
    const advance = (8 - monday.getDay()) % 7 || 7;
    monday.setDate(monday.getDate() + advance);
    const end = new Date(monday);
    end.setDate(end.getDate() + 6);
    return { ...filters, from: searchDate(monday.getTime()), to: searchDate(end.getTime()) };
  }
  const year = now.getFullYear(),
    month = now.getMonth();
  const start =
    filters.datePreset === "this-year"
      ? new Date(year, 0, 1)
      : new Date(year, month - (filters.datePreset === "last-month" ? 1 : 0), 1);
  const end =
    filters.datePreset === "this-year"
      ? new Date(year, 11, 31)
      : new Date(year, month + (filters.datePreset === "last-month" ? 0 : 1), 0);
  return { ...filters, from: searchDate(start.getTime()), to: searchDate(end.getTime()) };
}
export function matchesSearchFilters(
  row: {
    kind: string;
    amount?: number;
    date?: string;
    tags?: string[];
    status?: string;
    attachment?: boolean;
  },
  filters: SearchFilters,
) {
  filters = resolveSearchDates(filters);
  return (
    !amountRangeError(filters) &&
    (!(filters.minAmount || filters.maxAmount) ||
      (row.kind === "expense" &&
        Number.isFinite(row.amount) &&
        (!filters.minAmount || row.amount! >= Number(filters.minAmount)) &&
        (!filters.maxAmount || row.amount! <= Number(filters.maxAmount)))) &&
    (filters.kind === "all" || filters.kind === row.kind) &&
    (!filters.from || (!!row.date && row.date >= filters.from)) &&
    (!filters.to || (!!row.date && row.date <= filters.to)) &&
    (!filters.tag ||
      (row.tags || []).some((tag) =>
        tag.toLowerCase().includes(filters.tag.trim().toLowerCase()),
      )) &&
    (!filters.status || (row.status || "").toLowerCase() === filters.status.trim().toLowerCase()) &&
    (filters.attachment === "all" || !!row.attachment === (filters.attachment === "yes"))
  );
}
export function searchDate(timestamp: number | undefined) {
  if (!timestamp || !Number.isFinite(timestamp)) return "";
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
