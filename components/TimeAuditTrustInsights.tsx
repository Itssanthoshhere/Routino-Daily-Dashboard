"use client";
import { useMemo } from "react";
import type { DashboardEvent, TimeAuditCategory } from "@/types/dashboard";
import { formatMinutes } from "@/lib/timeAudit";
import {
  canUndoAuditCorrection,
  weeklyAuditRecap,
  type TimeAuditToolsPreference,
  type AuditCoverageConfidence,
} from "@/lib/timeAuditTools";
const button =
  "min-h-10 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-forest disabled:opacity-40";
export function TimeAuditTrustInsights({
  events,
  categories,
  tools,
  confidence,
  now,
  disabled,
  onUndo,
}: {
  events: DashboardEvent[];
  categories: TimeAuditCategory[];
  tools: TimeAuditToolsPreference;
  confidence: AuditCoverageConfidence;
  now: Date;
  disabled: boolean;
  onUndo: (id: string) => void;
}) {
  const recap = useMemo(
    () => weeklyAuditRecap(events, categories, now, tools.goals),
    [events, categories, now, tools.goals],
  );
  const category = (id: string | null) =>
    id === null ? "Keyword rules" : categories.find((c) => c.id === id)?.name || "Removed category";
  const history = [...(tools.history || [])].reverse();
  return (
    <div role="region" aria-label="Activity confidence tools" className="mt-4 space-y-3">
      <section
        aria-label="Time Audit coverage confidence"
        className="rounded-xl border border-line bg-[#f5f7f1] p-4"
      >
        <p className="text-xs font-semibold">{confidence.label}</p>
        <p className="mt-1 text-xs text-muted">{confidence.detail}</p>
      </section>
      <details className="rounded-2xl border border-line p-4">
        <summary className="cursor-pointer text-sm font-semibold">Weekly activity recap</summary>
        <section aria-label="Weekly activity recap" className="mt-4 space-y-4">
          <p className="text-xs text-muted">
            {recap.from.toLocaleDateString()} – {now.toLocaleDateString()} through{" "}
            {now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}, compared with
            matching weekdays and local time last week ({recap.previousStart.toLocaleDateString()} –{" "}
            {recap.previousEnd.toLocaleDateString()}). Both periods use current rules and
            corrections; overlaps count separately.
          </p>
          <p className="text-xs font-semibold">
            {confidence.partial
              ? "Partial or unverified coverage: differences may reflect missing events, not changed habits."
              : "Google archive fully loaded; totals still describe recorded eligible activity only."}
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ["This week so far", formatMinutes(Math.round(recap.total))],
              ["Matching period last week", formatMinutes(Math.round(recap.previousTotal))],
              ["Uncategorised this week", formatMinutes(Math.round(recap.uncategorised))],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-[#fafbf8] p-3">
                <p className="text-xs text-muted">{label}</p>
                <p className="mt-1 text-lg font-semibold">{value}</p>
              </div>
            ))}
          </div>
          <h4 className="text-sm font-semibold">Biggest category changes</h4>
          <ul className="space-y-2">
            {recap.changes.slice(0, 3).map((row) => (
              <li
                key={row.category.id}
                className="flex flex-wrap justify-between gap-2 rounded-xl bg-[#fafbf8] p-3 text-xs"
              >
                <strong>{row.category.name}</strong>
                <span>
                  {formatMinutes(Math.round(row.previous))} →{" "}
                  {formatMinutes(Math.round(row.current))} ·{" "}
                  {formatMinutes(Math.round(Math.abs(row.delta)))} {row.delta > 0 ? "more" : "less"}
                </span>
              </li>
            ))}
          </ul>
          {!recap.changes.length && (
            <p className="text-xs text-muted">
              No category difference in the loaded matching periods.
            </p>
          )}
          <h4 className="text-sm font-semibold">Target progress</h4>
          {!recap.targets.length ? (
            <p className="text-xs text-muted">
              No active category targets. Set an optional goal in Weekly category targets below.
            </p>
          ) : (
            <ul className="max-h-48 space-y-2 overflow-y-auto">
              {recap.targets.map((goal) => (
                <li key={goal.categoryId} className="rounded-lg bg-[#fafbf8] p-3 text-xs">
                  {category(goal.categoryId)} · {formatMinutes(Math.round(goal.actual))} /{" "}
                  {formatMinutes(goal.minutes)} ·{" "}
                  {goal.kind === "minimum"
                    ? goal.actual >= goal.minutes
                      ? "Goal reached"
                      : formatMinutes(Math.ceil(goal.minutes - goal.actual)) + " to goal"
                    : goal.actual > goal.minutes
                      ? formatMinutes(Math.round(goal.actual - goal.minutes)) + " over limit"
                      : formatMinutes(Math.floor(goal.minutes - goal.actual)) + " remaining"}
                </li>
              ))}
            </ul>
          )}
        </section>
      </details>
      <details className="rounded-2xl border border-line p-4">
        <summary className="cursor-pointer text-sm font-semibold">
          Correction history · {history.length}
        </summary>
        <div className="mt-4">
          <p className="text-xs text-muted">
            Up to 100 recent correction saves, including resets and undo. Earlier corrections have
            no invented history. Undo is available only for the latest unchanged correction on an
            event.
          </p>
          <ul className="mt-3 max-h-80 space-y-2 overflow-y-auto">
            {history.map((entry) => (
              <li key={entry.id} className="rounded-xl bg-[#fafbf8] p-3">
                <strong className="break-words text-sm">{entry.title}</strong>
                <p className="mt-1 text-xs text-muted">
                  {new Date(entry.at).toLocaleString()} · {category(entry.before)} →{" "}
                  {category(entry.after)}
                  {entry.undoOf ? " · Undo recorded" : ""}
                </p>
                <button
                  className={button + " mt-2"}
                  disabled={disabled || !canUndoAuditCorrection(tools, entry)}
                  aria-label={`Undo correction for ${entry.title} saved ${entry.at}`}
                  onClick={() => onUndo(entry.id)}
                >
                  Undo this correction
                </button>
              </li>
            ))}
          </ul>
          {!history.length && (
            <p className="mt-3 text-xs text-muted">
              No recorded correction history yet. New correction saves will appear here.
            </p>
          )}
        </div>
      </details>
    </div>
  );
}
