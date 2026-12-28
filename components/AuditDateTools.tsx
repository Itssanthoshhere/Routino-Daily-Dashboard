"use client";
import { useMemo, useState } from "react";
import type { DashboardEvent, TimeAuditCategory } from "@/types/dashboard";
import { auditPeriodBounds, summarizeAuditPeriod, type AuditPeriod } from "@/lib/auditPeriods";
import { formatMinutes, processEventForAudit } from "@/lib/timeAudit";
const input = "mt-1 min-h-11 w-full min-w-0 rounded-lg border border-line bg-white p-2 text-xs";
const button = "btn-theme min-h-11 rounded-lg border border-line px-3 text-xs font-semibold";
export function AuditDateTools({
  events,
  categories,
  partial,
  onView,
}: {
  events: DashboardEvent[];
  categories: TimeAuditCategory[];
  partial: boolean;
  onView: (period: AuditPeriod, category?: string) => void;
}) {
  const [mode, setMode] = useState("filter"),
    [a, setA] = useState<AuditPeriod>({ from: "", to: "" }),
    [b, setB] = useState<AuditPeriod>({ from: "", to: "" }),
    [applied, setApplied] = useState<{ a: AuditPeriod; b: AuditPeriod } | null>(null),
    [error, setError] = useState("");
  const compared = useMemo(() => {
    if (!applied) return null;
    const now = new Date(),
      rows = events.flatMap((event) => {
        const row = processEventForAudit(event, categories);
        return row ? [row] : [];
      });
    return {
      a: summarizeAuditPeriod(rows, applied.a, now),
      b: summarizeAuditPeriod(rows, applied.b, now),
    };
  }, [applied, events, categories]);
  const fields = (label: string, period: AuditPeriod, update: (next: AuditPeriod) => void) => (
    <fieldset className="min-w-0 rounded-xl border border-line p-3">
      <legend className="px-1 text-xs font-semibold">{label}</legend>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["from", "to"] as const).map((key) => (
          <label key={key} className="min-w-0 text-xs">
            {key === "from" ? "From" : "To"}
            <input
              aria-label={`${label} ${key}`}
              type="date"
              min="1000-01-01"
              required
              className={input}
              value={period[key]}
              onChange={(event) => {
                update({ ...period, [key]: event.target.value });
                setError("");
              }}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
  return (
    <details className="audit-date-tools group rounded-2xl border border-line bg-white p-4 text-sm shadow-sm">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 rounded-xl px-3 py-2 font-semibold transition-colors hover:bg-stone-50">
        <span
          aria-hidden="true"
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-forest/5 text-forest transition-transform group-open:rotate-90"
        >
          ›
        </span>
        <span className="min-w-0 flex-1">Custom ranges &amp; comparisons</span>
      </summary>
      <div className="mt-3 space-y-3">
        <div className="flex flex-wrap gap-2">
          {[
            ["filter", "Filter event log"],
            ["compare", "Compare periods"],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={button + (mode === id ? " bg-forest/5 text-forest" : "")}
              aria-pressed={mode === id}
              onClick={() => {
                setMode(id);
                setError("");
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            try {
              auditPeriodBounds(a);
              const now = new Date(),
                today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
              if (a.to > today || (mode === "compare" && b.to > today))
                throw Error("Choose dates through today; future time is not recorded activity.");
              if (mode === "compare") {
                auditPeriodBounds(b);
                setApplied({ a: { ...a }, b: { ...b } });
              } else onView(a);
              setError("");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Check these dates.");
            }
          }}
        >
          {fields("Period A", a, setA)}
          {mode === "compare" && fields("Period B", b, setB)}
          <button type="submit" className={button}>
            {mode === "compare" ? "Compare selected periods" : "Apply custom range"}
          </button>
        </form>
        {error && (
          <p role="alert" className="text-xs text-red-800">
            {error}
          </p>
        )}
        <p className="text-xs leading-relaxed text-muted">
          Local dates, inclusive From / To. Counts use elapsed calendar activity through now,
          clipped to each range; overlapping events count separately. Future time is excluded.{" "}
          {partial
            ? "History is partial; empty dates are not proof of no activity."
            : "Uses loaded calendars; no additional history is fetched."}
        </p>
        {mode === "compare" && compared && applied && (
          <section aria-label="Time Audit period comparison" className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {(["a", "b"] as const).map((key) => (
                <div key={key} className="rounded-xl border border-line bg-stone-50 p-3">
                  <h3 className="text-xs font-semibold">
                    Period {key.toUpperCase()} · {applied[key].from} – {applied[key].to}
                  </h3>
                  <p className="mt-2 text-xl font-semibold">
                    {formatMinutes(Math.round(compared[key].total))}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {compared[key].days} days ·{" "}
                    {formatMinutes(Math.round(compared[key].total / compared[key].days))}/day
                  </p>
                  <button
                    type="button"
                    className={button + " mt-2"}
                    onClick={() => onView(applied[key])}
                  >
                    View period {key.toUpperCase()} events
                  </button>
                </div>
              ))}
            </div>
            {compared.a.days !== compared.b.days && (
              <p className="text-xs text-muted">
                These periods have different lengths. Use the per-day values alongside the totals.
              </p>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line">
                    <th className="py-2">Category</th>
                    <th>Period A</th>
                    <th>Period B</th>
                    <th>B minus A</th>
                  </tr>
                </thead>
                <tbody>
                  {categories
                    .filter((cat) => compared.a.rows.has(cat.id) || compared.b.rows.has(cat.id))
                    .map((cat) => {
                      const left = compared.a.rows.get(cat.id)?.minutes || 0,
                        right = compared.b.rows.get(cat.id)?.minutes || 0,
                        delta = right - left;
                      return (
                        <tr key={cat.id} className="border-b border-line">
                          <th className="py-3 pr-3 font-medium">{cat.name}</th>
                          <td>{formatMinutes(Math.round(left))}</td>
                          <td>{formatMinutes(Math.round(right))}</td>
                          <td>
                            {Math.round(delta) === 0
                              ? "—"
                              : `${delta > 0 ? "+" : "−"}${formatMinutes(Math.round(Math.abs(delta)))}`}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
            {!compared.a.rows.size && !compared.b.rows.size && (
              <p className="text-xs text-muted">No loaded activity in either period.</p>
            )}
          </section>
        )}
      </div>
    </details>
  );
}
