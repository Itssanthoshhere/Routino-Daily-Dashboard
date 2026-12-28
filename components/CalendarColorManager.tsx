"use client";
import { useRef, useState } from "react";
import { Palette, Eye, Plus, Trash2, X, ArrowUp, ArrowDown, RotateCcw } from "lucide-react";
import {
  matchColorRule,
  colorName,
  defaultColorSettings,
  EVENT_COLORS,
  validColorSettings,
  type ColorState,
  type ColorSettings,
  type ColorChange,
} from "@/lib/calendarColorSettings";
type Preview = {
  changes: ColorChange[];
  totalChanges: number;
  scanned: number;
  hash: string;
  calendars: { id: string; name: string }[];
};
const localDate = (value: string) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value));
const button =
  "btn-theme inline-flex items-center justify-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold disabled:opacity-40";
export function CalendarColorManager({
  connected,
  onChanged,
  label = "Colour events",
}: {
  connected: boolean;
  onChanged?: () => void;
  label?: string;
}) {
  const [testTitle, setTestTitle] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<ColorState | null>(null);
  const [draft, setDraft] = useState<ColorSettings>(defaultColorSettings);
  const [tab, setTab] = useState<"rules" | "preview" | "history">("rules");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [calendars, setCalendars] = useState<{ id: string; name: string }[]>([]);
  const [confirmUndo, setConfirmUndo] = useState("");
  const update = (value: ColorSettings) => {
    setDraft(value);
    setPreview(null);
    setSelected([]);
    setMessage("");
  };
  const load = async () => {
    setBusy(true);
    setError("");
    setPreview(null);
    setSelected([]);
    setConfirmUndo("");
    try {
      const response = await fetch("/api/calendar/coloring", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setState(result.state);
      setDraft(clone(result.state.settings));
      setCalendars(result.calendars);
      setFrom(localDate(result.range.timeMin));
      setTo(localDate(result.range.timeMax));
      setMessage(
        result.warning ||
          (!result.durable
            ? "Cloud storage is not configured. Settings cannot sync across devices."
            : ""),
      );
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not load color settings.");
      setState(null);
    } finally {
      setBusy(false);
    }
  };
  const action = async (
    mode: "save" | "preview" | "apply" | "undo" | "recover",
    runId?: string,
  ) => {
    if (!state) return;
    const settings = {
      ...draft,
      rules: draft.rules.map((rule) => ({
        ...rule,
        name: rule.name.trim(),
        keywords: rule.keywords.map((word) => word.trim()).filter(Boolean),
      })),
    };
    if (["save", "preview", "apply"].includes(mode) && !validColorSettings(settings)) {
      setError("Give each rule a name, at least one keyword, and a valid color.");
      return;
    }
    const start = new Date(`${from}T00:00:00`),
      end = new Date(`${to}T23:59:59.999`);
    if (
      ["preview", "apply"].includes(mode) &&
      (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end < start)
    ) {
      setError("Choose a valid start and end date.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/calendar/coloring", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          revision: state.revision,
          settings,
          range:
            Number.isFinite(start.getTime()) && Number.isFinite(end.getTime())
              ? { timeMin: start.toISOString(), timeMax: end.toISOString() }
              : undefined,
          hash: preview?.hash,
          selectedKeys: selected,
          runId,
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Operation failed. Reload to inspect saved progress.");
      if (result.state) {
        window.dispatchEvent(new Event("routino:calendar-color-settings"));
        setState(result.state);
        setDraft(clone(result.state.settings));
        setPreview(null);
        setSelected([]);
      }
      if (result.preview) {
        setPreview(result.preview);
        setCalendars(result.preview.calendars);
        setSelected(result.preview.changes.map((change: ColorChange) => change.key));
        setTab("preview");
      }
      setMessage(result.message || "");
      setConfirmUndo("");
      if (mode === "apply" || mode === "undo") {
        if (onChanged) onChanged();
        else window.dispatchEvent(new Event("routino:calendar-colors-changed"));
      }
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Request failed. Reload to inspect progress.",
      );
    } finally {
      setBusy(false);
    }
  };
  const testedRule = testTitle.trim() ? matchColorRule(testTitle, draft) : undefined;
  const move = (index: number, step: number) => {
    const rules = [...draft.rules];
    [rules[index], rules[index + step]] = [rules[index + step], rules[index]];
    update({ ...draft, rules });
  };
  return (
    <>
      <button
        type="button"
        disabled={!connected}
        className={`${button} border-forest/25 bg-[#fdf2f2] text-forest`}
        title="Preview and apply calendar colours"
        onClick={() => {
          dialog.current?.showModal();
          setTab("preview");
          void load();
        }}
      >
        <Palette size={14} />
        {label}
      </button>
      <dialog
        ref={dialog}
        aria-label="Colour events"
        className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-4xl overflow-auto rounded-2xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-black/40"
      >
        <header className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-bold">Colour events</h3>
            <p className="mt-1 text-xs text-muted">
              Choose dates, preview changes, then apply. Your events stay unchanged until you press
              Apply.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close calendar colors"
            disabled={busy}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-[#fdf2f2] hover:text-forest focus-visible:ring-2 focus-visible:ring-forest"
            onClick={() => dialog.current?.close()}
          >
            <X size={18} />
          </button>
        </header>
        <nav aria-label="Calendar color tools" className="mt-4 flex flex-wrap gap-2">
          {(["rules", "preview", "history"] as const).map((name) => (
            <button
              type="button"
              key={name}
              className={`${button} ${tab === name ? "bg-[#fdf2f2] text-forest" : ""}`}
              onClick={() => setTab(name)}
            >
              {name === "rules"
                ? "Rules & exclusions"
                : name === "preview"
                  ? "Preview changes"
                  : "History & Undo"}
            </button>
          ))}
          <button
            type="button"
            disabled={busy}
            className={`${button} ml-auto`}
            onClick={() => void load()}
          >
            Reload saved
          </button>
        </nav>
        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-xs text-red-800">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="mt-3 rounded-lg bg-[#f5f6f2] p-3 text-xs">
            {message}
          </p>
        )}
        {busy && (
          <p role="status" className="mt-3 text-xs text-muted">
            Working… Keep this window open while changes are saved.
          </p>
        )}
        {state?.pendingRunId && (
          <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs">
            <p>
              A saved coloring operation is in progress. Reload for its latest status. After two
              minutes, recovery can release an interrupted operation; unconfirmed changes are not
              automatically undone.
            </p>
            <button
              type="button"
              disabled={busy}
              className={`${button} mt-2`}
              onClick={() => void action("recover")}
            >
              Recover interrupted operation
            </button>
          </div>
        )}
        <fieldset
          disabled={busy || !state || !!state.pendingRunId}
          className="mt-4 min-w-0 disabled:opacity-70"
        >
          {tab === "rules" && (
            <>
              <section className="mb-4 rounded-xl border border-line bg-[#fafbf8] p-3">
                <label className="block text-xs font-semibold">
                  Test an event title
                  <input
                    type="text"
                    maxLength={300}
                    value={testTitle}
                    placeholder="e.g. The Fantastic Four Movie"
                    className="mt-2 w-full rounded-lg border border-line bg-white p-2 font-normal"
                    onChange={(event) => setTestTitle(event.target.value)}
                  />
                </label>
                <p className="mt-2 text-[11px] text-muted">
                  Try a title against the rules below. This does not save or change any event.
                </p>
                <p role="status" className="mt-2 text-xs font-semibold">
                  {!testTitle.trim() ? (
                    "Type a title to see its matching colour."
                  ) : testedRule ? (
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor: EVENT_COLORS.find(
                            (color) => color.id === testedRule.colorId,
                          )?.hex,
                        }}
                      />
                      {testedRule.name} → {colorName(testedRule.colorId)}
                    </span>
                  ) : (
                    "No matching rule · current colour kept"
                  )}
                </p>
              </section>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted">
                  First matching enabled rule wins. Keywords are comma-separated.
                </p>
                <button
                  type="button"
                  disabled={draft.rules.length >= 30}
                  className={button}
                  onClick={() =>
                    update({
                      ...draft,
                      rules: [
                        ...draft.rules,
                        {
                          id: crypto.randomUUID(),
                          name: "New rule",
                          colorId: "3",
                          keywords: [""],
                          enabled: true,
                          match: "words",
                        },
                      ],
                    })
                  }
                >
                  <Plus size={13} />
                  Add rule
                </button>
              </div>
              <div className="mt-3 space-y-3">
                {draft.rules.map((rule, index) => (
                  <section key={rule.id} className="rounded-xl border border-line p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="text-xs">
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          onChange={(event) =>
                            update({
                              ...draft,
                              rules: draft.rules.map((item) =>
                                item.id === rule.id
                                  ? { ...item, enabled: event.target.checked }
                                  : item,
                              ),
                            })
                          }
                        />{" "}
                        Enabled
                      </label>
                      <input
                        aria-label={`Rule ${index + 1} name`}
                        maxLength={100}
                        value={rule.name}
                        className="min-w-0 flex-1 rounded-lg border border-line p-2 text-xs"
                        onChange={(event) =>
                          update({
                            ...draft,
                            rules: draft.rules.map((item) =>
                              item.id === rule.id ? { ...item, name: event.target.value } : item,
                            ),
                          })
                        }
                      />
                      <select
                        aria-label={`Color for ${rule.name}`}
                        value={rule.colorId}
                        className="rounded-lg border border-line p-2 text-xs"
                        onChange={(event) =>
                          update({
                            ...draft,
                            rules: draft.rules.map((item) =>
                              item.id === rule.id ? { ...item, colorId: event.target.value } : item,
                            ),
                          })
                        }
                      >
                        {EVENT_COLORS.map((color) => (
                          <option key={color.id} value={color.id}>
                            {color.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={index === 0}
                        aria-label={`Move ${rule.name} up`}
                        className={button}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={index === draft.rules.length - 1}
                        aria-label={`Move ${rule.name} down`}
                        className={button}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove rule ${rule.name}`}
                        className="rounded-lg p-2 text-muted hover:bg-red-50 hover:text-red-700"
                        onClick={() =>
                          update({
                            ...draft,
                            rules: draft.rules.filter((item) => item.id !== rule.id),
                          })
                        }
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                    <label className="mt-2 block text-xs">
                      Keywords for {rule.name}
                      <textarea
                        maxLength={10000}
                        value={rule.keywords.join(",")}
                        className="mt-1 w-full rounded-lg border border-line p-2"
                        onChange={(event) =>
                          update({
                            ...draft,
                            rules: draft.rules.map((item) =>
                              item.id === rule.id
                                ? { ...item, keywords: event.target.value.split(",") }
                                : item,
                            ),
                          })
                        }
                      />
                    </label>
                    <label className="mt-2 block text-xs">
                      Match mode for {rule.name}
                      <select
                        value={rule.match}
                        className="ml-2 rounded-lg border border-line p-2"
                        onChange={(event) =>
                          update({
                            ...draft,
                            rules: draft.rules.map((item) =>
                              item.id === rule.id
                                ? { ...item, match: event.target.value as "words" | "contains" }
                                : item,
                            ),
                          })
                        }
                      >
                        <option value="words">Whole words</option>
                        <option value="contains">Contains text</option>
                      </select>
                    </label>
                  </section>
                ))}
              </div>
              <details className="mt-4 rounded-xl border border-line p-3 text-xs">
                <summary className="cursor-pointer font-semibold">
                  Keep existing colors · exclusions
                </summary>
                <p className="mt-2 text-muted">
                  Excluded calendars and events are never changed by these rules. Saved exclusions
                  sync with your account.
                </p>
                {calendars.map((calendar) => (
                  <label key={calendar.id} className="mt-2 block">
                    <input
                      type="checkbox"
                      checked={draft.excludedCalendars.includes(calendar.id)}
                      onChange={(event) =>
                        update({
                          ...draft,
                          excludedCalendars: event.target.checked
                            ? [...draft.excludedCalendars, calendar.id]
                            : draft.excludedCalendars.filter((id) => id !== calendar.id),
                        })
                      }
                    />{" "}
                    Exclude {calendar.name}
                  </label>
                ))}
                <p className="mt-3 font-semibold">{draft.excludedEvents.length} excluded events</p>
                {draft.excludedEvents.map((key) => (
                  <div key={key} className="mt-2 flex items-center justify-between gap-3">
                    <span className="text-muted">
                      {draft.excludedEventNames?.[key] || "Excluded calendar event"}
                    </span>
                    <button
                      type="button"
                      className={button}
                      onClick={() =>
                        update({
                          ...draft,
                          excludedEvents: draft.excludedEvents.filter((item) => item !== key),
                          excludedEventNames: Object.fromEntries(
                            Object.entries(draft.excludedEventNames || {}).filter(
                              ([id]) => id !== key,
                            ),
                          ),
                        })
                      }
                    >
                      Allow coloring
                    </button>
                  </div>
                ))}
                <p className="mt-2 text-muted">Exclude individual events from the preview list.</p>
              </details>
              <button
                type="button"
                className={`${button} mt-4`}
                onClick={() => void action("save")}
              >
                Save rules & exclusions
              </button>
              <button
                type="button"
                className={`${button} ml-2 mt-4`}
                onClick={() => setTab("preview")}
              >
                <Eye size={13} />
                Preview before applying
              </button>
            </>
          )}
          {tab === "preview" && (
            <>
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs">
                  From
                  <input
                    type="date"
                    value={from}
                    className="mt-1 block rounded-lg border border-line p-2"
                    onInput={(event) => {
                      setFrom(event.currentTarget.value);
                      setPreview(null);
                    }}
                  />
                </label>
                <label className="text-xs">
                  Through
                  <input
                    type="date"
                    min={from || undefined}
                    value={to}
                    className="mt-1 block rounded-lg border border-line p-2"
                    onInput={(event) => {
                      setTo(event.currentTarget.value);
                      setPreview(null);
                    }}
                  />
                </label>
                <button type="button" className={button} onClick={() => void action("preview")}>
                  <Eye size={14} />
                  Preview changes
                </button>
              </div>
              <p className="mt-2 text-xs text-muted">
                Dates use this device’s timezone. Preview is read-only. Apply saves these rules and
                selected colors, up to 25 events per batch.
              </p>
              {preview && (
                <>
                  <p role="status" className="mt-4 text-sm font-semibold">
                    {preview.totalChanges} proposed changes · {preview.scanned} events checked
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Showing {preview.changes.length} changes. Already-correct, all-day, excluded,
                    and unmatched events are skipped.
                  </p>
                  <ul className="mt-3 max-h-[45vh] space-y-2 overflow-auto">
                    {preview.changes.map((change) => (
                      <li key={change.key} className="rounded-xl border border-line p-3 text-xs">
                        <label className="flex items-start gap-2">
                          <input
                            type="checkbox"
                            checked={selected.includes(change.key)}
                            onChange={(event) =>
                              setSelected(
                                event.target.checked
                                  ? [...selected, change.key]
                                  : selected.filter((key) => key !== change.key),
                              )
                            }
                          />
                          <span>
                            <strong>{change.title}</strong>
                            <span className="mt-1 block text-muted">
                              {new Date(change.start).toLocaleString()} ·{" "}
                              {
                                calendars.find((calendar) => calendar.id === change.calendarId)
                                  ?.name
                              }
                            </span>
                            <span className="mt-1 block">
                              {colorName(change.before)} → {colorName(change.after)}
                            </span>
                          </span>
                        </label>
                        <button
                          type="button"
                          className={`${button} mt-2`}
                          onClick={() => {
                            update({
                              ...draft,
                              excludedEvents: [...draft.excludedEvents, change.key],
                              excludedEventNames: {
                                ...draft.excludedEventNames,
                                [change.key]: change.title.slice(0, 250),
                              },
                            });
                            setTab("rules");
                          }}
                        >
                          Keep this event’s color
                        </button>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    disabled={!selected.length}
                    className={`${button} mt-4 bg-[#fdf2f2] text-forest`}
                    onClick={() => void action("apply")}
                  >
                    Apply {selected.length} selected & save rules
                  </button>
                </>
              )}
            </>
          )}
          {tab === "history" && (
            <>
              <p className="text-xs text-muted">
                Latest 10 batches. Undo restores only confirmed changes whose Google event version
                still matches. Newer edits are preserved.
              </p>
              {!state?.runs.length && (
                <p className="mt-3 text-sm text-muted">No coloring batches recorded yet.</p>
              )}
              <ul className="mt-3 space-y-3">
                {state?.runs.map((run) => (
                  <li key={run.id} className="rounded-xl border border-line p-3 text-xs">
                    <p className="font-semibold">
                      {new Date(run.createdAt).toLocaleString()} · {run.status}
                    </p>
                    <ul className="mt-2 max-h-48 space-y-1 overflow-auto">
                      {run.changes.map((change) => (
                        <li key={change.key}>
                          {change.title} · {colorName(change.before)} → {colorName(change.after)} ·{" "}
                          {change.status}
                        </li>
                      ))}
                    </ul>
                    {run.changes.some((change) => change.status === "applied") && (
                      <button
                        type="button"
                        className={`${button} mt-3`}
                        onClick={() => setConfirmUndo(run.id)}
                      >
                        <RotateCcw size={13} />
                        Undo this batch
                      </button>
                    )}
                    {confirmUndo === run.id && (
                      <div className="mt-3 rounded-lg bg-amber-50 p-3">
                        <p>Restore previous colors for unchanged events in this batch?</p>
                        <button
                          type="button"
                          className={`${button} mt-2`}
                          onClick={() => void action("undo", run.id)}
                        >
                          Confirm Undo
                        </button>
                        <button
                          type="button"
                          className={`${button} ml-2 mt-2`}
                          onClick={() => setConfirmUndo("")}
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </fieldset>
      </dialog>
    </>
  );
}
