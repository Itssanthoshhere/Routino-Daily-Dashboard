"use client";
import { useState } from "react";
import {
  categoryBudgetScenario,
  fireScenario,
  holdingConcentration,
  snapshotDifference,
  type FinanceSnapshot,
} from "@/lib/finance";
import { useFinanceDisplay } from "./FinanceDisplay";
const control =
  "min-h-10 max-w-full rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-700";
const input =
  "mt-1 min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-base text-slate-900 disabled:bg-slate-50";
export function FinanceConcentration({ data }: { data: FinanceSnapshot }) {
  const [owner, setOwner] = useState("My portfolio");
  const { money } = useFinanceDisplay();
  const portfolio = owner === "My portfolio" ? data.my : data.mother;
  const rows = holdingConcentration(portfolio).slice(0, 5);
  return (
    <details className="rounded-2xl border border-line bg-white p-4">
      <summary className="cursor-pointer py-2 text-sm font-semibold">Largest holdings</summary>
      <p className="my-2 text-xs text-muted">
        Top five positions within one owner’s portfolio. Shares are withheld when valuation or
        reconciliation is incomplete.
      </p>
      <label className="text-xs text-muted">
        Concentration portfolio
        <select
          aria-label="Concentration portfolio"
          value={owner}
          onChange={(e) => setOwner(e.target.value)}
          className={control + " my-2 ml-2"}
        >
          <option>My portfolio</option>
          <option>Mother’s portfolio</option>
        </select>
      </label>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="rounded-xl border border-line p-3 text-xs">
            <p className="break-words font-semibold">{row.name}</p>
            <div className="mt-1 flex flex-wrap justify-between gap-2">
              <span>{money(row.value)}</span>
              <span>
                {row.share === null
                  ? "Share unavailable"
                  : new Intl.NumberFormat("en-IN", {
                      style: "percent",
                      maximumFractionDigits: 1,
                    }).format(row.share) + " of portfolio"}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {!rows.length && <p className="py-2 text-xs text-muted">No holdings recorded.</p>}
    </details>
  );
}
export function FinanceSnapshotCompare({ data }: { data: FinanceSnapshot }) {
  const [earlier, setEarlier] = useState(""),
    [later, setLater] = useState("");
  const { money } = useFinanceDisplay();
  const difference = snapshotDifference(data.history, earlier, later);
  return (
    <details className="my-3 border-t border-line pt-2">
      <summary className="cursor-pointer py-2 text-sm font-semibold">
        Compare recorded snapshots
      </summary>
      <p className="mb-3 text-xs text-muted">
        Choose two dates for the same category and item, earlier then later. The nominal difference
        includes any contributions or withdrawals; it is not investment return.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { label: "Earlier snapshot", value: earlier, set: setEarlier },
          { label: "Later snapshot", value: later, set: setLater },
        ].map((field) => (
          <label key={field.label} className="min-w-0 text-xs text-muted">
            {field.label}
            <select
              aria-label={field.label}
              value={field.value}
              onChange={(e) => field.set(e.target.value)}
              className={control + " mt-1 w-full"}
            >
              <option value="">Choose a recorded row</option>
              {data.history.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.item} · {row.category} · {row.date ?? "Unknown date"}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <p role="status" className="mt-3 text-sm font-semibold">
        Recorded value difference: {difference === null ? "Unavailable" : money(difference)}
      </p>
      {earlier && later && difference === null && (
        <p className="mt-1 text-xs text-amber-800">
          Use the same item and category on two different known dates, with valid amounts and the
          earlier date first.
        </p>
      )}
    </details>
  );
}
export function FinanceCategoryScenario({ data }: { data: FinanceSnapshot }) {
  const [overrides, setOverrides] = useState<Record<number, string>>({}),
    [factor, setFactor] = useState<string | null>(null);
  const { hidden, money } = useFinanceDisplay();
  const multiplier = factor ?? (data.fire.multiplier === null ? "" : String(data.fire.multiplier));
  const monthly = categoryBudgetScenario(data.fire.items, overrides),
    target = monthly === null ? null : fireScenario(String(monthly), multiplier);
  return (
    <details className="mt-1">
      <summary className="cursor-pointer py-2 text-sm font-semibold">
        Try a category budget scenario
      </summary>
      <p className="mb-3 text-xs text-muted">
        Adjust individual planned categories temporarily. This uses the sum of categories, which can
        differ from the sheet’s recorded total. Saved figures are unchanged.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {data.fire.items.map((item) => (
          <label key={item.row} className="min-w-0 break-words text-xs text-muted">
            {item.name}
            <input
              aria-label={`Scenario category ${item.name}`}
              inputMode="decimal"
              disabled={hidden}
              value={
                hidden
                  ? "Hidden"
                  : (overrides[item.row] ?? (item.amount === null ? "" : String(item.amount)))
              }
              onChange={(e) => setOverrides((prev) => ({ ...prev, [item.row]: e.target.value }))}
              className={input}
            />
          </label>
        ))}
        <label className="min-w-0 text-xs text-muted">
          Category scenario multiplier
          <input
            aria-label="Category scenario multiplier"
            inputMode="decimal"
            disabled={hidden}
            value={hidden ? "Hidden" : multiplier}
            onChange={(e) => setFactor(e.target.value)}
            className={input}
          />
        </label>
      </div>
      <p role="status" className="mt-3 text-sm font-semibold">
        Category monthly total: {money(monthly)}
        <span className="mt-1 block">Category FIRE target: {money(target)}</span>
      </p>
      {target === null && (
        <p className="mt-1 text-xs text-amber-800">
          Every category needs a non-negative amount and the multiplier must be greater than zero.
        </p>
      )}
      <button
        type="button"
        className={control + " mt-3"}
        onClick={() => {
          setOverrides({});
          setFactor(null);
        }}
      >
        Reset category scenario
      </button>
    </details>
  );
}
export function FinanceSourceHealth({
  data,
  refreshError,
}: {
  data: FinanceSnapshot;
  refreshError: boolean;
}) {
  return (
    <details className="mt-4 border-t border-line pt-2">
      <summary className="cursor-pointer py-2 text-sm font-semibold">Source health</summary>
      <p className="mb-3 text-xs text-muted">
        These checks describe the last complete snapshot, not market quote times.
        {refreshError
          ? " The latest refresh failed; the entries below are from the previous successful read."
          : ""}
      </p>
      {!data.sources.length && (
        <p className="text-xs text-muted">Per-tab timestamps are unavailable for this snapshot.</p>
      )}
      <ul className="space-y-2">
        {data.sources.map((source) => (
          <li
            key={source.sheet}
            className="flex flex-wrap justify-between gap-2 rounded-xl border border-line p-3 text-xs"
          >
            <strong>{source.sheet}</strong>
            <span>
              Loaded ·{" "}
              {new Date(source.checkedAt).toLocaleString("en-IN", {
                day: "numeric",
                month: "short",
                hour: "numeric",
                minute: "2-digit",
                second: "2-digit",
              })}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
