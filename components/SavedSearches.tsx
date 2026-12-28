"use client";
import { useContext, useState } from "react";
import { AccountStorageContext } from "@/components/AccountStorage";
import { useWorkspacePreferences } from "@/components/WorkspacePreferences";
import { validSavedSearchPreference, type SavedSearchPreference } from "@/lib/savedSearches";
import {
  amountRangeError,
  emptySearchFilters,
  hasSearchFilters,
  type SearchFilters,
} from "@/lib/searchFilters";
export function SavedSearches({
  query,
  filters,
  onLoad,
}: {
  query: string;
  filters: SearchFilters;
  onLoad: (query: string, filters: SearchFilters) => void;
}) {
  const account = useContext(AccountStorageContext);
  const { records, save } = useWorkspacePreferences();
  const preference = records.find(
    (record): record is SavedSearchPreference =>
      record.id === "saved-searches" && validSavedSearchPreference(record),
  );
  const entries = preference?.entries || [];
  const [open, setOpen] = useState(false),
    [name, setName] = useState(""),
    [message, setMessage] = useState(""),
    [removing, setRemoving] = useState<string | null>(null);
  const write = (next: SavedSearchPreference["entries"]) => {
    const value: SavedSearchPreference = { id: "saved-searches", entries: next };
    if (!validSavedSearchPreference(value))
      throw Error("Check the search name, dates and amount range.");
    save([...records.filter((record) => record.id !== "saved-searches"), value]);
  };
  const button = "btn-theme min-h-11 rounded-lg border border-line bg-white px-3 py-2 text-[11px]";
  return (
    <section className="mt-2 text-xs" aria-label="Saved searches">
      <button type="button" className={button} aria-expanded={open} onClick={() => setOpen(!open)}>
        Saved searches ({entries.length})
      </button>
      {open && (
        <div className="mt-2 space-y-3 rounded-xl border border-line bg-white p-3">
          <p className="text-[11px] text-muted">
            Only searches you explicitly save are stored with your account. No automatic search
            history. Custom dates stay fixed; relative date presets recalculate using your local
            date when reopened.
          </p>
          <div className="flex flex-wrap gap-2" aria-label="Saved view starters">
            {[
              {
                name: "Overdue tasks",
                filters: {
                  ...emptySearchFilters,
                  kind: "task",
                  status: "open",
                  datePreset: "overdue",
                },
              },
              {
                name: "Next week’s tasks",
                filters: {
                  ...emptySearchFilters,
                  kind: "task",
                  status: "open",
                  datePreset: "next-week",
                },
              },
              {
                name: "Unread learning links",
                filters: {
                  ...emptySearchFilters,
                  kind: "saved",
                  status: "unread",
                  tag: "learning",
                },
              },
            ].map((view) => (
              <button
                key={view.name}
                type="button"
                className={button}
                onClick={() => {
                  onLoad("", view.filters);
                  setName(view.name);
                  setMessage("Preview loaded. Choose Save current search to keep this view.");
                }}
              >
                {view.name}
              </button>
            ))}
          </div>
          <form
            className="flex flex-wrap gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              try {
                if (!account) throw Error("Sign in to save searches.");
                if (entries.length >= 20)
                  throw Error("Remove a saved search before adding another (maximum 20).");
                write([
                  ...entries,
                  {
                    id: crypto.randomUUID(),
                    name: name.trim(),
                    query: query.trim(),
                    filters: { ...filters },
                  },
                ]);
                setName("");
                setMessage("Search added. Check workspace sync status to confirm account saving.");
              } catch (error) {
                setMessage(error instanceof Error ? error.message : "Search could not be saved.");
              }
            }}
          >
            <label className="min-w-0 flex-1 text-[11px]">
              Search name
              <input
                required
                maxLength={60}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Travel expenses"
                className="mt-1 min-h-11 w-full rounded-lg border border-line p-2 text-base sm:text-xs"
              />
            </label>
            <button
              className={button + " self-end disabled:opacity-50"}
              disabled={
                !account ||
                (!query.trim() && !hasSearchFilters(filters)) ||
                !!amountRangeError(filters)
              }
            >
              Save current search
            </button>
          </form>
          {!account && (
            <p className="text-[11px] text-muted">Sign in to save searches across devices.</p>
          )}
          <ul className="divide-y divide-line">
            {entries.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <button
                  type="button"
                  className={button + " min-w-0 break-words text-left"}
                  onClick={() => {
                    onLoad(entry.query, { ...entry.filters });
                    setMessage(`Loaded ${entry.name}.`);
                  }}
                >
                  {entry.name}
                </button>
                <button
                  type="button"
                  className={button + " text-red-700"}
                  aria-label={`${removing === entry.id ? "Confirm remove" : "Remove"} ${entry.name}`}
                  onClick={() => {
                    if (removing !== entry.id) {
                      setRemoving(entry.id);
                      return;
                    }
                    try {
                      write(entries.filter((item) => item.id !== entry.id));
                      setRemoving(null);
                      setMessage("Saved search removed.");
                    } catch {
                      setMessage("Could not remove saved search.");
                    }
                  }}
                >
                  {removing === entry.id ? "Confirm remove" : "Remove"}
                </button>
              </li>
            ))}
          </ul>
          <p role="status" className="text-[11px] text-muted">
            {message}
          </p>
        </div>
      )}
    </section>
  );
}
