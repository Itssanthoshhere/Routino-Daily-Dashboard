import { csvTextCell } from "@/lib/csv";
import type { TrackerExpense } from "@/types/dashboard";

/** Export a copy of the selected rows; stored descriptions and numbers stay unchanged. */
export function journalExpensesCsv(expenses: TrackerExpense[]): string {
  const headers = [
    "Date",
    "Item Description",
    "Category",
    "Debit (Expense)",
    "Credit (Income)",
    "Balance",
    "Notes",
  ];
  const rows = expenses.map((expense) =>
    [
      csvTextCell(expense.dateStr || ""),
      csvTextCell(expense.item || ""),
      csvTextCell(expense.category || ""),
      expense.amount || 0,
      expense.income || 0,
      expense.balance || "",
      csvTextCell(expense.notes || ""),
    ].join(","),
  );
  return "\uFEFF" + [headers.join(","), ...rows].join("\r\n") + "\r\n";
}
