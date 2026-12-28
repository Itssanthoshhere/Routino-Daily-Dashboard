export const quickCaptureActions = [
  { id: "task", label: "Task" },
  { id: "note", label: "Note" },
  { id: "scratchpad", label: "Scratchpad" },
  { id: "focus", label: "Focus" },
  { id: "link", label: "Save link" },
] as const;
export type QuickCaptureAction = (typeof quickCaptureActions)[number]["id"];
export type QuickCapturePreference = {
  id: "quick-capture";
  order: QuickCaptureAction[];
  hidden: QuickCaptureAction[];
};
export const defaultQuickCapture: QuickCapturePreference = {
  id: "quick-capture",
  order: quickCaptureActions.map((action) => action.id),
  hidden: [],
};
export function validQuickCapturePreference(value: unknown): value is QuickCapturePreference {
  if (!value || typeof value !== "object") return false;
  const v = value as QuickCapturePreference;
  const ids = (list: unknown): list is QuickCaptureAction[] =>
    Array.isArray(list) &&
    list.length <= quickCaptureActions.length &&
    new Set(list).size === list.length &&
    list.every((id) => quickCaptureActions.some((action) => action.id === id));
  return (
    v.id === "quick-capture" &&
    ids(v.order) &&
    (v.order.length === quickCaptureActions.length ||
      (v.order.length === 4 && !v.order.includes("link"))) &&
    ids(v.hidden) &&
    v.hidden.every((id) => v.order.includes(id)) &&
    v.hidden.length < v.order.length
  );
}
export function quickCapturePreference(records: { id: string }[]): QuickCapturePreference {
  const value = records.find(
    (record): record is QuickCapturePreference =>
      record.id === "quick-capture" && validQuickCapturePreference(record),
  );
  if (!value) return defaultQuickCapture;
  return value.order.includes("link") ? value : { ...value, order: [...value.order, "link"] };
}
export function visibleQuickCaptureActions(
  preference: QuickCapturePreference,
): QuickCaptureAction[] {
  return preference.order.filter((id) => !preference.hidden.includes(id));
}
/** Recover only this non-content guest layout, never another account's cache. */
export function guestQuickCaptureRecords(raw: string | null): QuickCapturePreference[] {
  try {
    const parsed = JSON.parse(raw || "[]");
    const value = Array.isArray(parsed) ? parsed.find(validQuickCapturePreference) : undefined;
    return value
      ? [{ id: "quick-capture", order: [...value.order], hidden: [...value.hidden] }]
      : [];
  } catch {
    return [];
  }
}
export function reorderQuickCapture(
  order: QuickCaptureAction[],
  id: QuickCaptureAction,
  direction: -1 | 1,
): QuickCaptureAction[] {
  const from = order.indexOf(id),
    to = from + direction;
  if (from < 0 || to < 0 || to >= order.length) return order;
  const next = [...order];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
