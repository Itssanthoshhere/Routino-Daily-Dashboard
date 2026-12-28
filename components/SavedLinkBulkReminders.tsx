"use client";
import { useRef, useState } from "react";
import type { QuickLink } from "@/types/dashboard";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export function SavedLinkBulkReminders({
  links,
  onApply,
}: {
  links: QuickLink[];
  onApply: (ids: string[], date: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [date, setDate] = useState(""),
    [review, setReview] = useState<{ ids: string[]; key: string; date: string } | null>(null),
    [message, setMessage] = useState("");
  const key = JSON.stringify(links);
  return (
    <>
      <button
        type="button"
        disabled={!links.length}
        className="btn-theme min-h-11 rounded-lg border border-line px-3 text-[11px]"
        onClick={() => {
          setDate("");
          setReview(null);
          setMessage("");
          dialog.current?.showModal();
        }}
      >
        Set selected reminders
      </button>
      <dialog
        ref={dialog}
        aria-label="Bulk saved-link reminders"
        className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-md overflow-auto rounded-2xl border border-line bg-white p-5 text-xs backdrop:bg-black/40"
      >
        <h3 className="font-semibold">Set or clear selected reminders</h3>
        <p className="mt-2 text-muted">
          Only selected links in the current filtered view change. Reviewed links remain reviewed
          and do not alert. Undo restores prior dates.
        </p>
        <label className="mt-3 block">
          Reminder date (blank clears)
          <input
            aria-label="Bulk saved-link reminder date"
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setReview(null);
            }}
            className="mt-1 min-h-11 w-full rounded-lg border border-line p-2"
          />
        </label>
        <ul className="my-3 max-h-40 overflow-auto">
          {links.map((link) => (
            <li key={link.id} className="border-b border-line py-2">
              {link.title} · {link.readingReminderDate || "No date"} → {date || "Clear date"}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-theme min-h-11 rounded-lg border border-line px-3"
            onClick={() => dialog.current?.close()}
          >
            Cancel reminders
          </button>
          {review && review.key === key && review.date === date ? (
            <button
              type="button"
              className="btn-theme min-h-11 rounded-lg border border-line px-3"
              onClick={() => {
                try {
                  onApply(review.ids, date);
                  dialog.current?.close();
                } catch {
                  setMessage("Reminder update could not be saved.");
                }
              }}
            >
              Confirm reminder changes
            </button>
          ) : (
            <button
              type="button"
              disabled={!links.length}
              className="btn-theme min-h-11 rounded-lg border border-line px-3"
              onClick={() => {
                if (date && !isSubscriptionDate(date)) {
                  setMessage("Choose a valid date.");
                  return;
                }
                setReview({ ids: links.map((link) => link.id), key, date });
              }}
            >
              Review reminder changes
            </button>
          )}
        </div>
        {review && review.key !== key && (
          <p role="status" className="mt-2">
            Selection or records changed. Review again.
          </p>
        )}
        <p role="status" className="mt-2">
          {message}
        </p>
      </dialog>
    </>
  );
}
