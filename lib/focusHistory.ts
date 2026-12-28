import { validFocusRecord, type FocusRecord, type FocusSession } from "@/lib/focusWorkspace";
import { localDay } from "@/lib/taskDates";
import { csvTextCell } from "@/lib/csv";
export function focusHistory(records: FocusRecord[], query = "", from = "", to = "") {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return Array.from(
    new Map(
      records
        .filter((r): r is FocusSession => r.kind === "session" && validFocusRecord(r))
        .map((r) => [r.id, r]),
    ).values(),
  )
    .filter((r) => {
      const day = localDay(new Date(r.completedAt));
      return (
        (!from || day >= from) &&
        (!to || day <= to) &&
        tokens.every((t) => `${r.taskTitle} ${r.taskId || "unassigned"}`.toLowerCase().includes(t))
      );
    })
    .sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
}
export function focusHistoryCsv(rows: FocusSession[]) {
  return (
    "\uFEFF" +
    [
      ["Session ID", "Task", "Task ID", "Completed at", "Minutes"].map(csvTextCell).join(","),
      ...rows.map((r) =>
        [
          csvTextCell(r.id),
          csvTextCell(r.taskTitle),
          csvTextCell(r.taskId || ""),
          csvTextCell(r.completedAt),
          String(r.minutes),
        ].join(","),
      ),
    ].join("\r\n") +
    "\r\n"
  );
}
