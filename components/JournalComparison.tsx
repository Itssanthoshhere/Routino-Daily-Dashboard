"use client";
import { useState } from "react";
import { BarChart3, ChevronDown, Info } from "lucide-react";
import type { TrackerExpenseJournal } from "@/types/trackers";
import { journalCategoryTotals } from "@/lib/journalComparison";
const money = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(n);
export function JournalComparison({
  journals,
}: {
  journals: Record<string, TrackerExpenseJournal>;
}) {
  const keys = Object.keys(journals).sort(
    (a, b) => journals[b].year - journals[a].year || a.localeCompare(b),
  );
  const [leftKey, setLeft] = useState(keys[0] || "");
  const [rightKey, setRight] = useState(
    keys.find((k) => journals[k].year !== journals[keys[0]]?.year) || keys[1] || "",
  );
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const left = journals[leftKey],
    right = journals[rightKey];
  const a = left ? journalCategoryTotals(left, month) : null,
    b = right ? journalCategoryTotals(right, month) : null;
  const categories = Array.from(
    new Set([...Array.from(a?.keys() || []), ...Array.from(b?.keys() || [])]),
  ).sort();
  return (
    <details className="expense-review group mt-4 rounded-2xl border border-line bg-white text-xs shadow-sm">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl p-4 transition-colors hover:bg-stone-50 sm:px-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/5 text-forest">
          <BarChart3 size={19} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Compare journal years</span>
          <span className="mt-0.5 block text-[11px] text-muted">
            Same month · Category by category
          </span>
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="border-t border-line p-4 sm:p-5">
        <p className="mb-3 text-[11px] leading-relaxed text-muted">
          Compare same-month ledger debits by category. Choose matching journal types; credits and
          Summary-tab pivot totals are excluded.
        </p>
        <div className="grid grid-cols-1 gap-3 rounded-xl border border-line bg-stone-50/60 p-3 sm:grid-cols-3">
          {[
            { label: "First journal", value: leftKey, change: setLeft },
            { label: "Second journal", value: rightKey, change: setRight },
          ].map((s) => (
            <label key={s.label} className="min-w-0 flex-1">
              {s.label}
              <select
                aria-label={s.label}
                value={s.value}
                onChange={(e) => s.change(e.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-line bg-white p-2"
              >
                <option value="">Choose journal</option>
                {keys.map((k) => (
                  <option key={k} value={k}>
                    {journals[k].title}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Month
            <select
              aria-label="Comparison month"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="mt-1 block min-h-11 w-full rounded-lg border border-line bg-white p-2"
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {new Intl.DateTimeFormat("en", { month: "long" }).format(new Date(2024, i, 1))}
                </option>
              ))}
            </select>
          </label>
        </div>
        {left && right && (
          <>
            <p className="my-3 text-[11px] leading-relaxed text-muted">
              {left.title} ({left.journalSync || "loaded"}) versus {right.title} (
              {right.journalSync || "loaded"}). Missing months or partial sync can make comparisons
              incomplete.
            </p>
            {!a || !b ? (
              <p role="status">One journal is unavailable. Sync before comparing.</p>
            ) : (
              <div className="max-h-80 overflow-auto rounded-xl border border-line">
                <table className="w-full text-left">
                  <caption className="sr-only">Same-month journal category comparison</caption>
                  <thead className="sticky top-0 bg-stone-50 text-[10px] text-muted">
                    <tr>
                      <th className="p-2">Category</th>
                      <th className="p-2">First</th>
                      <th className="p-2">Second</th>
                      <th className="p-2">First − second</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((c) => (
                      <tr key={c} className="border-t border-line">
                        <th className="p-3 font-medium text-ink">{c}</th>
                        <td className="p-2">{a.has(c) ? money(a.get(c)!) : "No rows"}</td>
                        <td className="p-2">{b.has(c) ? money(b.get(c)!) : "No rows"}</td>
                        <td className="p-2">
                          {a.has(c) && b.has(c) ? money(a.get(c)! - b.get(c)!) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!categories.length && <p className="py-3">No dated rows loaded for this month.</p>}
              </div>
            )}
          </>
        )}
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-stone-50 p-3 text-[10px] leading-relaxed text-muted">
          <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          <p>
            An absent category means no loaded rows, not verified zero spending. Sources stay
            separate and current category names are matched exactly.
          </p>
        </div>
      </div>
    </details>
  );
}
