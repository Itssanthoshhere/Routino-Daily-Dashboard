"use client";
import { useState } from "react";
import { Copy, ChevronDown, Info, ArrowUpRight } from "lucide-react";
import { expenseDuplicateGroups } from "@/lib/expenseDuplicates";
import type { TrackerExpenseJournal } from "@/types/dashboard";
export function ExpenseDuplicates({
  journals,
  onOpen,
}: {
  journals: Record<string, TrackerExpenseJournal>;
  onOpen: (journal: string, id: string) => void;
}) {
  const { groups, scanned } = expenseDuplicateGroups(journals);
  const [limit, setLimit] = useState(10);
  return (
    <details className="expense-review group my-4 rounded-2xl border border-line bg-white text-xs shadow-sm">
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl p-4 transition-colors hover:bg-stone-50 sm:px-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/5 text-forest">
          <Copy size={19} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Possible duplicate expenses</span>
          <span className="mt-0.5 block text-[11px] text-muted">
            Matching loaded records · Review only
          </span>
        </span>
        <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-1.5 text-[10px] font-semibold text-muted">
          {groups.length} {groups.length === 1 ? "group" : "groups"}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="space-y-3 border-t border-line p-4 sm:p-5">
        <p className="text-[11px] leading-relaxed text-muted">
          Scanned {scanned} loaded rows. Candidates share a valid date, debit amount and item name.
        </p>
        <div className="flex items-start gap-2 rounded-xl bg-stone-50 p-3 text-[10px] leading-relaxed text-muted">
          <Info size={14} aria-hidden="true" className="mt-0.5 shrink-0" />
          <p>
            Repeated purchases or overlapping journals may be legitimate. Nothing is deleted or
            excluded from totals.
          </p>
        </div>
        <ul className="max-h-96 space-y-3 overflow-y-auto overscroll-contain p-1 -mx-1">
          {groups.slice(0, limit).map((group) => (
            <li key={group.key} className="rounded-xl border border-line p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <strong className="block break-words text-xs text-ink">
                    {group.rows[0].row.item}
                  </strong>
                  <p className="mt-1 text-[10px] text-muted">
                    {group.rows[0].row.dateStr} · {group.rows.length} matching rows
                  </p>
                </div>
                <span className="rounded-lg bg-stone-50 px-2.5 py-1.5 text-[11px] font-semibold tabular-nums text-ink">
                  Debit {group.rows[0].row.amount.toFixed(2)}
                </span>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {group.rows.map((entry) => (
                  <li key={`${entry.journal}:${entry.row.id}`} className="min-w-0 max-w-full">
                    <button
                      type="button"
                      className="btn-theme flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-left text-[11px]"
                      onClick={() => onOpen(entry.journal, entry.row.id)}
                    >
                      <span className="min-w-0 break-words">
                        Review {entry.title} · {entry.row.category} · {entry.row.id}
                      </span>
                      <ArrowUpRight size={13} aria-hidden="true" className="shrink-0 text-muted" />
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        {!groups.length && (
          <p className="rounded-xl border border-dashed border-line p-4 text-xs leading-relaxed text-muted">
            No exact candidate groups in the loaded rows. This does not guarantee there are no
            duplicates.
          </p>
        )}
        {groups.length > limit && (
          <button
            type="button"
            className="btn-theme min-h-11 rounded-lg border border-line px-3"
            onClick={() => setLimit(limit + 10)}
          >
            Show more candidate groups
          </button>
        )}
      </div>
    </details>
  );
}
