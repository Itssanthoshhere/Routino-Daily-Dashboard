"use client";
import { paymentCsv } from "@/lib/paymentCsv";
import { useState } from "react";
import { Search, Download, SlidersHorizontal } from "lucide-react";
import { filterPayments, type PaymentFilters, type SpendingPayment } from "@/lib/monthlySpending";
export function PaymentHistory({ payments }: { payments: SpendingPayment[] }) {
  const [filters, setFilters] = useState<PaymentFilters>({});
  const [limit, setLimit] = useState(25);
  const update = (key: keyof PaymentFilters, value: string) => {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setLimit(25);
  };
  const rows = filterPayments(payments, filters);
  const control =
    "mt-1 min-h-11 min-w-0 w-full rounded-lg border border-line bg-white p-2 text-base sm:text-xs";
  return (
    <section className="mt-5 border-t border-line pt-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="inline-flex items-center gap-2 font-semibold">
          <Search size={15} aria-hidden="true" className="text-forest" />
          Search all payment history
        </h4>
        <button
          type="button"
          disabled={!rows.length}
          className="btn-theme inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-[11px] disabled:opacity-50"
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([paymentCsv(rows)], { type: "text/csv;charset=utf-8" }),
            );
            const link = document.createElement("a");
            link.href = url;
            link.download = "routino-filtered-payments.csv";
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          <Download size={13} aria-hidden="true" />
          Export {rows.length} rows as CSV
        </button>
      </div>
      <div className="mt-3 rounded-xl border border-line bg-stone-50/60 p-3">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <label className="min-w-0 text-[11px]">
            Service, date or amount
            <input
              className={control}
              value={filters.query || ""}
              onChange={(event) => update("query", event.target.value)}
              placeholder="Search recorded payments"
            />
          </label>
          <label className="min-w-0 text-[11px]">
            Currency
            <select
              className={control}
              value={filters.currency || ""}
              onChange={(event) => update("currency", event.target.value)}
            >
              <option value="">All currencies</option>
              {Array.from(new Set(payments.map((row) => row.currency))).map((currency) => (
                <option key={currency}>{currency}</option>
              ))}
            </select>
          </label>
        </div>
        <details className="mt-2">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-[11px] font-medium text-muted">
            <SlidersHorizontal size={14} aria-hidden="true" />
            Date &amp; amount filters
            {filters.from || filters.to || filters.minimum || filters.maximum ? " · Active" : ""}
          </summary>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="min-w-0 text-[11px]">
              From date
              <input
                type="date"
                className={control}
                value={filters.from || ""}
                onChange={(event) => update("from", event.target.value)}
              />
            </label>
            <label className="min-w-0 text-[11px]">
              To date
              <input
                type="date"
                className={control}
                min={filters.from || undefined}
                value={filters.to || ""}
                onChange={(event) => update("to", event.target.value)}
              />
            </label>
            <label className="min-w-0 text-[11px]">
              Minimum amount
              <input
                type="number"
                min="0"
                step="0.01"
                className={control}
                value={filters.minimum || ""}
                onChange={(event) => update("minimum", event.target.value)}
              />
            </label>
            <label className="min-w-0 text-[11px]">
              Maximum amount
              <input
                type="number"
                min={filters.minimum || "0"}
                step="0.01"
                className={control}
                value={filters.maximum || ""}
                onChange={(event) => update("maximum", event.target.value)}
              />
            </label>
          </div>
        </details>
      </div>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-2">
        <p role="status" className="min-w-0 flex-1 text-[10px] leading-relaxed text-muted">
          {rows.length} matching payments across all recorded months. Amount bounds apply in each
          payment's original currency.
        </p>
        <button
          type="button"
          className="btn-theme-quiet min-h-11 rounded-lg px-2 text-[11px]"
          onClick={() => {
            setFilters({});
            setLimit(25);
          }}
        >
          Reset filters
        </button>
      </div>
      <ul className="mt-2 max-h-64 space-y-2 overflow-y-auto overscroll-contain">
        {rows.slice(0, limit).map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-line p-3"
          >
            <span className="min-w-0 flex-1 break-words">
              <span className="block font-medium text-ink">{row.name}</span>
              <span className="mt-1 block text-[10px] text-muted">{row.date}</span>
            </span>
            <strong className="text-[11px] tabular-nums">
              {new Intl.NumberFormat("en-IN", { style: "currency", currency: row.currency }).format(
                row.amount,
              )}
            </strong>
          </li>
        ))}
      </ul>
      {!rows.length && (
        <p className="mt-2 rounded-xl border border-dashed border-line p-4 text-center text-[11px] text-muted">
          No payments match these filters.
        </p>
      )}
      {rows.length > limit && (
        <button
          type="button"
          className="btn-theme mt-2 min-h-11 rounded-lg border border-line px-3 py-2"
          onClick={() => setLimit((previous) => previous + 25)}
        >
          Show more payments
        </button>
      )}
    </section>
  );
}
