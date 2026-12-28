import type { SpendingPayment } from "@/lib/monthlySpending";
import { csvTextCell } from "@/lib/csv";
export function paymentCsv(rows: SpendingPayment[]): string {
  return (
    "\uFEFF" +
    [
      ["Date", "Service", "Amount", "Currency"],
      ...rows.map((row) => [row.date, row.name, row.amount.toFixed(2), row.currency]),
    ]
      .map((row) => row.map(csvTextCell).join(","))
      .join("\r\n") +
    "\r\n"
  );
}
