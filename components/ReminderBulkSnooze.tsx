"use client";
import { useState } from "react";
import { bulkReminderSnooze } from "@/lib/bulkReminderSnooze";
import type { UnifiedReminder } from "@/lib/unifiedReminders";
import { reminderOccurrence, snoozeUntil, reminderSnoozes } from "@/lib/reminderSnooze";
import { useWorkspacePreferences } from "@/components/WorkspacePreferences";
export function ReminderBulkSnooze({
  items,
  selected,
  onSelected,
}: {
  items: UnifiedReminder[];
  selected: string[];
  onSelected: (ids: string[]) => void;
}) {
  const { records, saveSnoozesWithUndo } = useWorkspacePreferences();
  const [choice, setChoice] = useState("hour"),
    [preview, setPreview] = useState<{ key: string; until: string } | null>(null),
    [message, setMessage] = useState("");
  const rows = items.filter((i) =>
    selected.includes(reminderOccurrence(i.id, i.occurrence || i.date)),
  );
  const entries = reminderSnoozes(records),
    key = JSON.stringify([rows, choice, entries]);
  const button = "btn-theme min-h-11 rounded-lg border border-line px-3 text-xs";
  return (
    <section
      aria-label="Bulk reminder snooze"
      className="my-3 rounded-xl border border-line p-3 text-xs"
    >
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={button}
          onClick={() =>
            onSelected(items.map((i) => reminderOccurrence(i.id, i.occurrence || i.date)))
          }
        >
          Select visible reminders
        </button>
        <button type="button" className={button} onClick={() => onSelected([])}>
          Clear reminder selection
        </button>
      </div>
      <p className="my-2 text-muted">
        {rows.length} selected in this view. Deadlines stay unchanged; only reminder delivery is
        deferred.
      </p>
      <label>
        Bulk snooze time
        <select
          aria-label="Bulk snooze time"
          value={choice}
          onChange={(e) => setChoice(e.target.value)}
          className="ml-2 min-h-11 rounded-lg border border-line bg-white p-2"
        >
          <option value="hour">In 1 hour</option>
          <option value="tomorrow">Tomorrow 9 AM</option>
          <option value="week">In 1 week</option>
        </select>
      </label>
      <button
        type="button"
        className={button + " ml-2 mt-2 disabled:opacity-40"}
        disabled={!rows.length}
        onClick={() => {
          setPreview({ key, until: snoozeUntil(choice) });
          setMessage("");
        }}
      >
        Preview bulk snooze
      </button>
      {preview?.key === key && (
        <div className="mt-3">
          <p>Defer until {new Date(preview.until).toLocaleString()}</p>
          <ul className="my-2 max-h-32 overflow-auto">
            {rows.map((r) => (
              <li
                key={reminderOccurrence(r.id, r.occurrence || r.date)}
                className="break-words py-1"
              >
                {r.title} · {r.date}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={button}
              onClick={() => {
                try {
                  const next = bulkReminderSnooze(rows, entries, preview.until);
                  saveSnoozesWithUndo(next);
                  setPreview(null);
                  onSelected([]);
                  setMessage(
                    "Reminders snoozed locally. Check sync status for account saving. Undo is available in Undo history.",
                  );
                } catch (e) {
                  setMessage(e instanceof Error ? e.message : "Could not snooze reminders.");
                }
              }}
            >
              Confirm bulk snooze
            </button>
            <button type="button" className={button} onClick={() => setPreview(null)}>
              Cancel bulk snooze
            </button>
          </div>
        </div>
      )}
      {message && (
        <p role="status" className="mt-2">
          {message}
        </p>
      )}
    </section>
  );
}
