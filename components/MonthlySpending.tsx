"use client";
import type { TrackerExpenseJournal } from "@/types/dashboard";
import { PaymentHistory } from "@/components/PaymentHistory";
import { useRef, useState } from "react";
import { Wallet, Info } from "lucide-react";
import type { Subscription } from "@/types/subscriptions";
import type { AirtelData } from "@/types/airtel";
import { recordedPayments, monthlySpending, compareMonthlySpending } from "@/lib/monthlySpending";
const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(amount);
export function MonthlySpending({
  subscriptions,
  airtel,
  journals = {},
  embedded = false,
}: {
  subscriptions: Subscription[];
  airtel: AirtelData;
  journals?: Record<string, TrackerExpenseJournal>;
  embedded?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [month, setMonth] = useState(() =>
    new Intl.DateTimeFormat("en-CA").format(new Date()).slice(0, 7),
  );
  const payments = recordedPayments(subscriptions, airtel, journals);
  const report = monthlySpending(payments, month);
  const comparison = compareMonthlySpending(payments, month);
  return (
    <>
      {embedded && (
        <section className="rounded-2xl border border-line bg-white p-5">
          <h3 className="font-semibold">Monthly payments · subscriptions & recharges</h3>
          <label className="mt-3 block text-xs">
            Month
            <input
              aria-label="Monthly payments month"
              type="month"
              className="ml-3 rounded border border-line p-2"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </label>
          <p className="mt-3 text-xl font-bold">
            {report.totals.map((total) => money(total.amount, total.currency)).join(" + ") ||
              "No recorded payments"}
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            {report.services.map((service) => (
              <li
                key={`${service.name}:${service.currency}`}
                className="flex justify-between gap-3"
              >
                <span>
                  {service.name} · {service.count} payments
                </span>
                <strong>{money(service.amount, service.currency)}</strong>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">
            Your confirmed payments by payment month. Airtel journal entries and saved edits are
            merged once. Failed attempts, deleted entries, payments by others and family profiles
            are excluded. This breakdown is not added again to journal totals.
          </p>
        </section>
      )}
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        className="btn-theme rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold"
      >
        Monthly report
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="monthly-spending-title"
        className="monthly-payments m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-hidden rounded-3xl border border-line bg-white p-0 text-ink shadow-xl backdrop:bg-black/40"
      >
        <div className="flex max-h-[88dvh] flex-col">
          <header className="flex shrink-0 items-center gap-3 border-b border-line p-4 sm:px-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/5 text-forest">
              <Wallet size={20} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h3 id="monthly-spending-title" className="text-base font-bold">
                Monthly payments
              </h3>
              <p className="mt-0.5 text-[11px] text-muted">
                Recorded payments · No currency conversion
              </p>
            </div>
            <button
              autoFocus
              type="button"
              onClick={() => dialog.current?.close()}
              className="btn-theme min-h-11 rounded-xl border border-line bg-white px-3 text-xs font-semibold"
            >
              Close
            </button>
          </header>
          <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5">
            <div className="rounded-2xl border border-line bg-stone-50/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                  Selected month
                </p>
                <label className="flex min-w-0 items-center gap-2 text-xs">
                  Month
                  <input
                    type="month"
                    className="min-h-11 min-w-0 max-w-full rounded-lg border border-line bg-white p-2"
                    value={month}
                    onChange={(event) => setMonth(event.target.value)}
                  />
                </label>
              </div>
              <p className="mt-3 break-words text-xl font-bold text-ink">
                {report.totals.map((total) => money(total.amount, total.currency)).join(" + ") ||
                  "No recorded payments"}
              </p>
              <p className="mt-1 text-[11px] text-muted">
                {report.rows.length} recorded {report.rows.length === 1 ? "payment" : "payments"} in
                this month
              </p>
              <div className="mt-3 space-y-1 border-t border-line pt-3 text-[11px] leading-relaxed text-muted">
                {comparison.currencies.map((item) => (
                  <p key={item.currency}>
                    {item.difference > 0 ? "↑" : item.difference < 0 ? "↓" : "="}{" "}
                    {money(Math.abs(item.difference), item.currency)}{" "}
                    {item.difference > 0 ? "more" : item.difference < 0 ? "less" : "change"} than{" "}
                    {comparison.previousMonth}
                    {item.percent === null
                      ? " · no recorded baseline for a percentage"
                      : ` · ${Math.abs(item.percent)}%`}
                  </p>
                ))}
                <p>Comparison uses recorded payments, not estimated recurring charges.</p>
              </div>
            </div>
            <details className="mt-3 rounded-xl border border-line px-3 text-[11px] text-muted">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 font-medium">
                <Info size={14} aria-hidden="true" />
                How payments are counted
              </summary>
              <p className="pb-3 leading-relaxed">
                Recorded subscription payments and your Airtel payments only. Failed attempts,
                payments by others, future projections, and duplicate bundle costs are excluded.
                Invoice history is used only when journal payments are absent. No currency
                conversion.
              </p>
            </details>
            <ul className="mt-3 max-h-52 divide-y divide-line overflow-y-auto">
              {report.services.map((service) => (
                <li
                  key={`${service.name}:${service.currency}`}
                  className="flex flex-wrap justify-between gap-2 py-2 text-xs"
                >
                  <span className="min-w-0 break-words">
                    {service.name} · {service.count} payments
                  </span>
                  <strong>{money(service.amount, service.currency)}</strong>
                </li>
              ))}
            </ul>
            <details className="mt-3 rounded-xl border border-line px-3 text-xs">
              <summary className="min-h-11 cursor-pointer py-3 font-medium">
                Payment details ({report.rows.length})
              </summary>
              <ul className="max-h-52 space-y-2 overflow-y-auto pb-3 text-[11px]">
                {report.rows.map((row) => (
                  <li key={row.id} className="break-words">
                    {row.date} · {row.name} · {money(row.amount, row.currency)}
                  </li>
                ))}
              </ul>
            </details>
            <PaymentHistory payments={payments} />
          </div>
        </div>
      </dialog>
    </>
  );
}
