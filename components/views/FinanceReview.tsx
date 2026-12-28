"use client";
import { useState } from "react";
import { snapshotAllocations, type FinanceSnapshot, type FinanceValueChange } from "@/lib/finance";
import { useFinanceDisplay } from "./FinanceDisplay";
const select = "mt-1 min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-xs";
export function FinanceAllocationHistory({ data }: { data: FinanceSnapshot }) {
  const [earlier, setEarlier] = useState(""),
    [later, setLater] = useState("");
  const snapshots = snapshotAllocations(data),
    before = snapshots.find((row) => row.date === earlier),
    after = snapshots.find((row) => row.date === later);
  const comparable = !!(before?.complete && after?.complete && earlier < later);
  return (
    <details className="my-3 border-t border-line pt-2">
      <summary className="cursor-pointer py-2 text-sm font-semibold">
        Compare recorded allocation
      </summary>
      <p className="mb-3 text-xs text-muted">
        Compare complete same-date snapshots against the current asset list. Mixed dates, duplicates
        and missing values are not combined. This shows recorded allocation, not investment returns.
      </p>
      {!snapshots.some((row) => row.complete) && (
        <p className="mb-3 text-xs text-amber-800">
          No complete same-date asset snapshot is available yet.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {[
          { label: "Earlier allocation date", value: earlier, set: setEarlier },
          { label: "Later allocation date", value: later, set: setLater },
        ].map((field) => (
          <label className="min-w-0 text-xs text-muted" key={field.label}>
            {field.label}
            <select
              aria-label={field.label}
              value={field.value}
              onChange={(e) => field.set(e.target.value)}
              className={select}
            >
              <option value="">Choose a recorded date</option>
              {snapshots.map((row) => (
                <option key={row.date} value={row.date} disabled={!row.complete}>
                  {row.date} ·{" "}
                  {row.complete ? "Complete" : `${row.known}/${row.expected} assets · Incomplete`}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      {comparable ? (
        <ul className="mt-3 space-y-2">
          {before!.rows.map((row, index) => {
            const end = after!.rows[index];
            const delta = (end.share! - row.share!) * 100;
            return (
              <li key={row.item} className="rounded-xl border border-line p-3 text-xs">
                <strong>{row.item}</strong>
                <span className="mt-1 block">
                  {(row.share! * 100).toFixed(1)}% → {(end.share! * 100).toFixed(1)}% ·{" "}
                  {delta > 0 ? "+" : ""}
                  {delta.toFixed(1)} percentage points
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        earlier &&
        later && (
          <p role="status" className="mt-3 text-xs text-amber-800">
            Select two complete dates, with the earlier date first.
          </p>
        )
      )}
    </details>
  );
}
export function FinanceRefreshChanges({
  comparison,
}: {
  comparison: { from: string; to: string; rows: FinanceValueChange[] } | null;
}) {
  const { money, decimal } = useFinanceDisplay();
  if (!comparison) return null;
  return (
    <details className="rounded-xl border border-line bg-white p-3">
      <summary className="cursor-pointer py-2 text-xs font-semibold">
        Refresh changes · {comparison.rows.length} value changes
      </summary>
      <p className="mb-3 text-xs text-muted">
        Compares the last two successful reads in this visit (
        {new Date(comparison.from).toLocaleTimeString("en-IN")} →{" "}
        {new Date(comparison.to).toLocaleTimeString("en-IN")}). Value changes can reflect units,
        quotes or sheet edits; they are not gains or losses. Changed row identities appear as
        removed and added.
      </p>
      {!comparison.rows.length && (
        <p className="text-xs text-muted">No loaded holding values changed.</p>
      )}
      <ul className="space-y-2">
        {comparison.rows.map((row) => (
          <li key={row.key} className="rounded-xl border border-line p-3 text-xs">
            <strong className="break-words">{row.label}</strong>
            <p className="mt-1 text-muted">
              {row.owner} · {row.field} · {row.kind}
            </p>
            <p className="mt-1">
              {row.kind === "added"
                ? "Not previously present"
                : row.field === "Units"
                  ? decimal(row.before)
                  : money(row.before)}{" "}
              →{" "}
              {row.kind === "removed"
                ? "No longer present"
                : row.field === "Units"
                  ? decimal(row.after)
                  : money(row.after)}
            </p>
          </li>
        ))}
      </ul>
    </details>
  );
}
