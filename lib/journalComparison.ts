import type { TrackerExpenseJournal } from "@/types/trackers";
/** Compare ledger rows only: pivot category/month intersections are not supplied by Sheets. */
export function journalCategoryTotals(journal: TrackerExpenseJournal, month: number) {
  if (journal.journalSync === "unavailable") return null;
  const totals = new Map<string, number>();
  for (const row of journal.expenses)
    if (row.month === month && Number.isFinite(row.amount)) {
      const category = row.category.trim() || "Uncategorised";
      totals.set(category, (totals.get(category) || 0) + row.amount);
    }
  return totals;
}
