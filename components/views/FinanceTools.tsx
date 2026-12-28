"use client";
import { FinanceAllocationHistory } from "./FinanceReview";
import { useFinanceDisplay } from "./FinanceDisplay";
import {
  FinanceCategoryScenario,
  FinanceSnapshotCompare,
  FinanceSourceHealth,
} from "./FinanceInsights";
import { useState } from "react";
import { allocationGap, fireScenario, type FinanceSnapshot } from "@/lib/finance";
const control =
  "min-h-10 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-700";
const summary = "cursor-pointer py-2 text-sm font-semibold";
export function FinanceBudgetTools({ data }: { data: FinanceSnapshot }) {
  const { money, hidden } = useFinanceDisplay();
  const [monthly, setMonthly] = useState<string | null>(null),
    [factor, setFactor] = useState<string | null>(null);
  const spending =
    monthly ?? (data.fire.monthlyBudget === null ? "" : String(data.fire.monthlyBudget));
  const multiple = factor ?? (data.fire.multiplier === null ? "" : String(data.fire.multiplier));
  const result = fireScenario(spending, multiple);
  const validLines = data.fire.items.every((item) => item.amount !== null);
  const subtotal = data.fire.items.reduce((sum, item) => sum + (item.amount ?? 0), 0);
  const matches =
    validLines &&
    data.fire.monthlyBudget !== null &&
    Math.abs(subtotal - data.fire.monthlyBudget) <= 0.02;
  return (
    <div className="mt-3 border-t border-line pt-2">
      <details>
        <summary className={summary}>Budget breakdown</summary>
        <p className="mb-3 text-xs text-muted">
          Planned monthly spending from your sheet; these are not recorded expenses. Shares use the
          complete category subtotal, not a differing recorded Total.
        </p>
        <dl className="space-y-2">
          {data.fire.items.map((item) => (
            <div key={item.row} className="flex items-start justify-between gap-3 text-xs">
              <dt className="min-w-0 break-words">{item.name}</dt>
              <dd className="shrink-0 font-semibold">
                {money(item.amount)}
                {validLines && subtotal > 0 && item.amount !== null && (
                  <span className="ml-2 font-normal text-muted">
                    {((item.amount / subtotal) * 100).toFixed(1)}%
                  </span>
                )}
              </dd>
            </div>
          ))}
        </dl>
        {!data.fire.items.length ? (
          <p className="py-2 text-xs text-muted">No budget categories recorded.</p>
        ) : (
          <p className={"mt-3 text-xs " + (matches ? "text-muted" : "text-amber-800")}>
            {matches
              ? "Categories match the recorded monthly total."
              : `Known category subtotal ${money(subtotal)} · ${validLines ? "Does not match the recorded total." : "Some category amounts are unavailable."}`}
          </p>
        )}
      </details>
      <details className="mt-1">
        <summary className={summary}>Try a FIRE scenario</summary>
        <p className="mb-3 text-xs text-muted">
          Temporary calculation: monthly spending × 12 × multiplier. Your saved budget and target
          stay unchanged.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <label className="min-w-0 text-xs text-muted">
            Scenario monthly spending
            <input
              aria-label="Scenario monthly spending"
              inputMode="decimal"
              disabled={hidden}
              value={hidden ? "Hidden" : spending}
              onChange={(e) => setMonthly(e.target.value)}
              className="mt-1 min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-base text-slate-900"
            />
          </label>
          <label className="min-w-0 text-xs text-muted">
            Scenario multiplier
            <input
              aria-label="Scenario multiplier"
              inputMode="decimal"
              disabled={hidden}
              value={hidden ? "Hidden" : multiple}
              onChange={(e) => setFactor(e.target.value)}
              className="mt-1 min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-base text-slate-900"
            />
          </label>
        </div>
        <p role="status" className="mt-3 break-words text-sm font-semibold">
          Scenario target: {money(result)}
        </p>
        {result === null && (
          <p className="mt-1 text-xs text-amber-800">
            Enter non-negative spending and a multiplier greater than zero.
          </p>
        )}
        <button
          type="button"
          className={control + " mt-3"}
          onClick={() => {
            setMonthly(null);
            setFactor(null);
          }}
        >
          Reset to sheet values
        </button>
      </details>
      <FinanceCategoryScenario
        key={JSON.stringify(data.fire.items.map((item) => [item.row, item.name]))}
        data={data}
      />
    </div>
  );
}
export function FinanceAllocationGap({
  actual,
  target,
}: {
  actual: number | null;
  target: number | null;
}) {
  const gap = allocationGap(actual, target);
  return (
    <p className="mt-2 text-xs font-medium text-muted">
      {gap === null
        ? "Gap unavailable"
        : Math.abs(gap) < 0.05
          ? "On target"
          : `${Math.abs(gap).toLocaleString("en-IN", { maximumFractionDigits: 1 })} percentage points ${gap > 0 ? "above" : "below"} target`}
    </p>
  );
}
export function FinanceHealth({
  data,
  refreshError = false,
}: {
  data: FinanceSnapshot;
  refreshError?: boolean;
}) {
  const holdings = [
    ...data.my.holdings.map((h) => ({ ...h, owner: "My portfolio" })),
    ...data.mother.holdings.map((h) => ({ ...h, owner: "Mother’s portfolio" })),
  ];
  const problems = holdings.filter((h) => h.issue);
  return (
    <section aria-label="Valuation health" className="rounded-2xl border border-line bg-white p-4">
      <h2 className="text-base font-semibold">Valuation health</h2>
      <p className="mt-2 text-xs text-muted">
        Checks apply to loaded values. Quote timestamps are not supplied by these tabs, so valid
        values may still be delayed.
      </p>
      <p className="my-3 text-sm font-semibold">
        {holdings.length - problems.length} of {holdings.length} holdings have usable values
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {[
          ["My portfolio", data.my],
          ["Mother’s portfolio", data.mother],
        ].map(([label, p]) => {
          const portfolio = p as FinanceSnapshot["my"];
          return (
            <p key={String(label)} className="rounded-xl border border-line p-3 text-xs">
              <strong>{String(label)}</strong>
              <span className="mt-1 block">
                {portfolio.reconciled
                  ? "Matches source totals"
                  : portfolio.missing
                    ? "Incomplete valuation"
                    : "Source total needs review"}
              </span>
            </p>
          );
        })}
      </div>
      {!problems.length && (
        <p className="mt-3 text-xs text-muted">No holding-level issues detected.</p>
      )}
      <ul className="mt-3 space-y-2">
        {problems.map((h) => (
          <li key={h.id} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
            <p className="break-words font-semibold">{h.name}</p>
            <p className="mt-1">
              {h.owner} · {h.issue}
            </p>
            <a
              className="mt-2 inline-block min-h-10 py-2 font-semibold text-red-700 underline"
              href={
                data.spreadsheetUrl +
                `#gid=${h.sheet === "Stocks" ? 1944409347 : h.sheet === "MF" ? 1871855708 : 601034776}&range=A${h.row}:I${h.row}`
              }
              target="_blank"
              rel="noopener noreferrer"
            >
              Review source row
            </a>
          </li>
        ))}
      </ul>
      <FinanceSourceHealth data={data} refreshError={refreshError} />
    </section>
  );
}
export function FinanceHistory({ data }: { data: FinanceSnapshot }) {
  const { money } = useFinanceDisplay();
  const [category, setCategory] = useState("All");
  const categories = Array.from(new Set(data.history.map((row) => row.category))).filter(Boolean);
  const rows = data.history
    .filter((row) => category === "All" || row.category === category)
    .slice()
    .sort((a, b) =>
      a.date === b.date
        ? a.row - b.row
        : a.date === null
          ? 1
          : b.date === null
            ? -1
            : b.date.localeCompare(a.date),
    );
  return (
    <section aria-label="Snapshot history" className="rounded-2xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Snapshot history</h2>
        <a
          className={control}
          href={data.spreadsheetUrl + "#gid=1559675584"}
          target="_blank"
          rel="noopener noreferrer"
        >
          View snapshots in Sheets
        </a>
      </div>
      <p className="mt-2 text-xs text-muted">
        Recorded category values, newest first. Rows can have different dates; they are not a
        complete portfolio time series or investment returns. Live refresh does not create
        snapshots.
      </p>
      <FinanceSnapshotCompare data={data} />
      <FinanceAllocationHistory data={data} />
      <label className="my-3 block text-xs text-muted">
        Snapshot category
        <select
          aria-label="Snapshot category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={control + " ml-2 max-w-full"}
        >
          <option>All</option>
          {categories.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <p role="status" className="mb-3 text-xs text-muted">
        {rows.length} recorded entries
      </p>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="rounded-xl border border-line p-3 text-xs">
            <div className="flex flex-wrap justify-between gap-2">
              <span className="break-words font-semibold">{row.item}</span>
              <span className="font-semibold">{money(row.amount)}</span>
            </div>
            <p className="mt-1 text-muted">
              {row.category} · {row.date ?? row.dateLabel}
              {!row.date && row.dateLabel !== "Date unavailable" ? " · Date not recognised" : ""}
            </p>
            <a
              className="mt-1 inline-block min-h-10 py-2 text-red-700 underline"
              href={data.spreadsheetUrl + `#gid=1559675584&range=A${row.row}:D${row.row}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              View recorded row
            </a>
          </li>
        ))}
      </ul>
      {!rows.length && (
        <p className="py-3 text-sm text-muted">No snapshot entries recorded for this category.</p>
      )}
    </section>
  );
}
