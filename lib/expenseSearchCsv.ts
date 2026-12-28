import { csvTextCell } from "@/lib/csv";
import type { WorkspaceSearchResult } from "@/lib/workspaceSearch";
import type { TrackerExpenseJournal } from "@/types/trackers";
const numberCell = (value: number | null | undefined) =>
  typeof value === "number" && Number.isFinite(value) ? String(value) : "";
/** Export complete source fields for matched expense rows, without parsing preview text. */
export function expenseSearchCsv(
  results: WorkspaceSearchResult[],
  journals: Record<string, TrackerExpenseJournal>,
): string {
  const sources = new Map(
    Object.entries(journals).map(([key, journal]) => [
      key,
      { journal, rows: new Map(journal.expenses.map((row) => [row.id, row])) },
    ]),
  );
  const headers = [
    "Journal key",
    "Journal",
    "Record ID",
    "Year",
    "Date",
    "Item",
    "Category",
    "Expense (INR)",
    "Income (INR)",
    "Notes",
  ];
  const rows = results
    .filter((result) => result.kind === "expense")
    .map((result) => {
      const source = result.journalKey === undefined ? undefined : sources.get(result.journalKey);
      const row = result.expenseId === undefined ? undefined : source?.rows.get(result.expenseId);
      if (!source || !row)
        throw new Error("Expense results changed. Search again before exporting.");
      return [
        csvTextCell(result.journalKey!),
        csvTextCell(source.journal.title),
        csvTextCell(row.id),
        numberCell(row.year),
        csvTextCell(row.dateStr || ""),
        csvTextCell(row.item || ""),
        csvTextCell(row.category || ""),
        numberCell(row.amount),
        numberCell(row.income),
        csvTextCell(row.notes || ""),
      ].join(",");
    });
  return "\uFEFF" + [headers.map(csvTextCell).join(","), ...rows].join("\r\n") + "\r\n";
}
