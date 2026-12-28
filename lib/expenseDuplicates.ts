import type { TrackerExpenseJournal, TrackerExpense } from "@/types/dashboard";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export type ExpenseDuplicate = { journal: string; title: string; row: TrackerExpense };
/** Conservative candidates only: identical local transaction date, debit amount and normalised item. */
export function expenseDuplicateGroups(journals: Record<string, TrackerExpenseJournal>) {
  const groups = new Map<string, ExpenseDuplicate[]>();
  let scanned = 0;
  for (const [journal, data] of Object.entries(journals))
    for (const row of data.expenses) {
      scanned++;
      const date =
          row.month && row.day
            ? `${row.year}-${String(row.month).padStart(2, "0")}-${String(row.day).padStart(2, "0")}`
            : row.dateStr?.slice(0, 10),
        item = row.item?.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
      if (!isSubscriptionDate(date) || !item || !Number.isFinite(row.amount) || row.amount <= 0)
        continue;
      const key = JSON.stringify([date, row.amount, item]);
      const entries = groups.get(key) || [];
      if (!entries.some((e) => e.journal === journal && e.row.id === row.id))
        entries.push({ journal, title: data.title, row });
      groups.set(key, entries);
    }
  return {
    scanned,
    groups: Array.from(groups.entries())
      .filter(([, rows]) => rows.length > 1)
      .map(([key, rows]) => ({ key, rows })),
  };
}
