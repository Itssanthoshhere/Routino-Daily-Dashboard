"use client";
import { AuditRuleWorkbench } from "@/components/AuditRuleWorkbench";
import { timeAuditKeywordOverlaps } from "@/lib/timeAuditPreferences";
import { TimeAuditTrustInsights } from "@/components/TimeAuditTrustInsights";
import { useMemo, useState } from "react";
import type { DashboardEvent, TimeAuditCategory } from "@/types/dashboard";
import { withFoodCategory, formatMinutes } from "@/lib/timeAudit";
import {
  auditReviewRows,
  groupedAuditReview,
  auditTargetPacing,
  auditTitleConflicts,
  explainAuditMatch,
  undoAuditCorrection,
  type AuditCoverageConfidence,
  auditRuleImpact,
  auditWeekProgress,
  setAuditCorrection,
  type TimeAuditToolsPreference,
} from "@/lib/timeAuditTools";
const button =
  "min-h-10 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-forest disabled:opacity-40";
const field = "min-h-10 w-full min-w-0 rounded-xl border border-line bg-white p-2 text-sm";
export function AuditRuleImpact({
  events,
  before,
  after,
  now,
}: {
  events: DashboardEvent[];
  before: TimeAuditCategory[];
  after: TimeAuditCategory[];
  now: Date;
}) {
  const conflicts = timeAuditKeywordOverlaps(after);
  const titleConflicts = useMemo(() => {
    const seen = new Set<string>();
    return groupedAuditReview(auditReviewRows(events, after, now)).flatMap((group) => {
      const title = group[0].row.title;
      if (seen.has(title)) return [];
      seen.add(title);
      const matches = auditTitleConflicts(title, after);
      return matches.length > 1 ? [{ title, matches }] : [];
    });
  }, [events, after, now]);
  const impact = useMemo(
    () => auditRuleImpact(events, before, after, now),
    [events, before, after, now],
  );
  return (
    <section
      aria-label="Rule impact preview"
      className="rounded-2xl border border-line bg-[#f5f7f1] p-4 text-xs"
    >
      <h4 className="font-semibold">Rule impact preview</h4>
      <p className="mt-2">
        {impact.changed.length} {impact.changed.length === 1 ? "event" : "events"} ·{" "}
        {formatMinutes(Math.round(impact.minutes))} would change category
      </p>
      <p className="mt-1 text-muted">
        Loaded eligible history through now; not a complete calendar unless coverage is complete.
        One-event corrections take priority. Preview only.
      </p>
      {conflicts.length > 0 && (
        <div role="status" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <strong>Rule conflicts · {conflicts.length}</strong>
          <ul className="mt-2 max-h-32 overflow-y-auto">
            {conflicts.map((c) => (
              <li key={c.keyword}>
                “{c.keyword}” matches {c.categories.map((x) => x.name).join(", ")}.{" "}
                {c.categories[0].name} wins by category priority.
              </li>
            ))}
          </ul>
          <p>
            Different keywords can also match the same title; inspect Explain match and the impact
            preview before saving.
          </p>
        </div>
      )}
      {titleConflicts.length > 0 && (
        <details className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <summary className="cursor-pointer font-semibold">
            Titles matching multiple categories · {titleConflicts.length}
          </summary>
          <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto">
            {titleConflicts.slice(0, 30).map((c) => (
              <li key={JSON.stringify([c.title, c.matches.map((m) => m.category.id)])}>
                <strong>{c.title}</strong>:{" "}
                {c.matches.map((m) => `${m.category.name} (“${m.keyword}”)`).join(" → ")}. First
                match wins unless a one-event correction overrides it.
              </li>
            ))}
          </ul>
          <p>Showing up to 30 title groups in loaded history.</p>
        </details>
      )}
      <ul className="mt-3 max-h-48 space-y-2 overflow-y-auto">
        {impact.changed.slice(0, 30).map((item) => (
          <li key={item.key} className="rounded-lg bg-white p-2">
            <strong className="break-words">{item.row.title}</strong>
            <p>
              {item.row.category.name} → {item.to.name} · {formatMinutes(Math.round(item.minutes))}
            </p>
          </li>
        ))}
      </ul>
      {impact.changed.length > 30 && (
        <p className="mt-2 text-muted">Showing the first 30 changed events.</p>
      )}
    </section>
  );
}
export function TimeAuditReviewTools({
  events,
  categories,
  tools,
  confidence,
  onSave,
  onRules,
  ready,
  saveStatus,
  now,
}: {
  events: DashboardEvent[];
  categories: TimeAuditCategory[];
  tools: TimeAuditToolsPreference;
  confidence: AuditCoverageConfidence;
  onSave: (next: TimeAuditToolsPreference, baseline: TimeAuditToolsPreference) => Promise<void>;
  onRules: (categories: TimeAuditCategory[]) => Promise<void>;
  ready: boolean;
  saveStatus: string;
  now: Date;
}) {
  const [all, setAll] = useState(false),
    [grouped, setGrouped] = useState(false),
    [search, setSearch] = useState(""),
    [selected, setSelected] = useState(""),
    [categoryId, setCategoryId] = useState(""),
    [keyword, setKeyword] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  const [goalCategory, setGoalCategory] = useState(""),
    [goalHours, setGoalHours] = useState(""),
    [goalKind, setGoalKind] = useState<"minimum" | "maximum">("minimum");
  const rows = useMemo(() => auditReviewRows(events, categories, now), [events, categories, now]);
  const other = rows.filter(
    (item) => item.row.category.id === "other" || item.row.category.name.toLowerCase() === "other",
  );
  const visible = (all ? rows : other).filter((item) =>
    (item.row.title + " " + item.row.calendarName).toLowerCase().includes(search.toLowerCase()),
  );
  const groups = groupedAuditReview(visible);
  const displayRows = grouped ? groups.map((group) => group[0]) : visible;
  const active = rows.find((item) => item.key === selected),
    week = useMemo(() => auditWeekProgress(events, categories, now), [events, categories, now]);
  const save = async (next: TimeAuditToolsPreference | (() => TimeAuditToolsPreference)) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await onSave(typeof next === "function" ? next() : next, tools);
      setMessage("Changes saved on this device. Account sync status is shown below.");
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save. Your draft remains here.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <section
      aria-label="Time Audit review tools"
      className="rounded-2xl border border-line bg-white p-5 shadow-card sm:p-6"
    >
      <h3 className="text-base font-semibold">Review & plan your time</h3>
      <p className="mt-1 text-xs text-muted">
        Review loaded history, correct one event, or set optional weekly goals. Calendar entries are
        never edited.
      </p>
      <AuditRuleWorkbench
        categories={categories}
        disabled={!ready || busy}
        onSave={onRules}
        onBusy={setBusy}
        renderImpact={(after) => (
          <AuditRuleImpact events={events} before={categories} after={after} now={now} />
        )}
      />
      <TimeAuditTrustInsights
        events={events}
        categories={categories}
        tools={tools}
        confidence={confidence}
        now={now}
        disabled={!ready || busy}
        onUndo={(id) => {
          void save(() => undoAuditCorrection(tools, id));
        }}
      />
      <details className="mt-4 rounded-2xl border border-line p-4">
        <summary className="cursor-pointer text-sm font-semibold">
          Uncategorised review · {other.length} {other.length === 1 ? "event" : "events"}
        </summary>
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <button className={button} onClick={() => setAll(!all)}>
              {all ? "Show uncategorised only" : "Review all events"}
            </button>
            <input
              className={field + " sm:max-w-sm"}
              aria-label="Search audit review events"
              placeholder="Find an event to correct…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button className={button} aria-pressed={grouped} onClick={() => setGrouped(!grouped)}>
            {grouped ? "Show individual events" : "Group repeated titles"}
          </button>
          {grouped && (
            <p className="text-xs text-muted">
              {groups.length} title {groups.length === 1 ? "group" : "groups"}. Save a reusable rule
              to classify matching titles together; one-event corrections still apply only to the
              selected occurrence.
            </p>
          )}
          <p className="text-xs text-muted">
            {visible.length} matching {visible.length === 1 ? "event" : "events"} in loaded elapsed
            history. Showing up to 30; search to find more.
          </p>
          <ul className="max-h-72 space-y-2 overflow-y-auto">
            {displayRows.slice(0, 30).map((item) => (
              <li
                key={item.key}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#fafbf8] p-3"
              >
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold">
                    {item.row.title}
                    {grouped && (
                      <span className="ml-2 text-xs text-muted">
                        {groups.find((g) => g[0].key === item.key)?.length} occurrences
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-muted">
                    {item.row.start.toLocaleDateString()} · {item.row.calendarName} ·{" "}
                    {item.row.category.name}
                    {item.event.auditCategoryId ? " · Corrected" : ""}
                  </p>
                  <details className="mt-2 text-xs">
                    <summary className="cursor-pointer font-semibold text-forest">
                      Explain match
                    </summary>
                    <p className="mt-1 max-w-lg text-muted">
                      {explainAuditMatch(item.event, categories)}
                    </p>
                  </details>
                </div>
                <button
                  className={button}
                  disabled={!ready || busy}
                  aria-label={`Correct category for ${item.row.title}`}
                  onClick={() => {
                    setSelected(item.key);
                    setCategoryId(item.row.category.id);
                    setKeyword(
                      (item.row.category.id === "other" ||
                        item.row.category.name.toLowerCase() === "other") &&
                        item.row.title.length <= 200
                        ? item.row.title.trim().toLowerCase()
                        : "",
                    );
                    setError("");
                  }}
                >
                  Correct category
                </button>
              </li>
            ))}
          </ul>
          {!visible.length && (
            <p className="text-sm text-muted">No matching events in loaded history.</p>
          )}
          {active && (
            <div className="space-y-3 rounded-2xl border border-line p-4">
              <h4 className="break-words text-sm font-semibold">Correct: {active.row.title}</h4>
              <label className="block text-xs">
                Category for this event
                <select
                  className={field + " mt-1"}
                  aria-label="Category for this event"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs">
                Rule keyword for matching events
                <input
                  className={field + " mt-1"}
                  aria-label="Rule keyword for matching events"
                  maxLength={200}
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="A specific word or phrase"
                />
              </label>
              <p className="text-xs text-muted">
                Uncategorized titles are prefilled as a specific phrase. Choose a category and save
                once to classify all matching loaded and future events. You can shorten the phrase
                for a broader match; review the impact first.
              </p>
              {keyword.trim() &&
                (() => {
                  const draft = withFoodCategory(
                    categories.map((c) =>
                      c.id === categoryId
                        ? {
                            ...c,
                            keys: [
                              ...c.keys,
                              ...(c.keys.some(
                                (k) => k.toLowerCase() === keyword.trim().toLowerCase(),
                              )
                                ? []
                                : [keyword.trim().toLowerCase()]),
                            ],
                          }
                        : c,
                    ),
                  );
                  return (
                    <>
                      <AuditRuleImpact
                        events={events}
                        before={categories}
                        after={draft}
                        now={now}
                      />
                      <button
                        className={button}
                        disabled={
                          busy ||
                          !ready ||
                          !categories.some(
                            (c) =>
                              c.id === categoryId &&
                              c.id !== "other" &&
                              c.name.toLowerCase() !== "other",
                          )
                        }
                        onClick={async () => {
                          setBusy(true);
                          setError("");
                          try {
                            await onRules(draft);
                            setKeyword("");
                            setSelected("");
                            setMessage(
                              "Rule saved. Matching loaded and future events use your category rules; existing one-event corrections still take priority.",
                            );
                          } catch {
                            setError("Could not save keyword. Your draft is preserved.");
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Save rule for matching events
                      </button>
                    </>
                  );
                })()}
              <p className="text-xs font-semibold text-muted">Only this event instead</p>
              <div className="flex flex-wrap gap-2">
                <button
                  className={button}
                  disabled={busy || !ready || !categories.some((c) => c.id === categoryId)}
                  onClick={async () => {
                    if (await save(() => setAuditCorrection(tools, active.event, categoryId)))
                      setSelected("");
                  }}
                >
                  Save one-event correction
                </button>
                <button
                  className={button}
                  disabled={
                    busy || !ready || !tools.corrections.some((c) => c.eventKey === active.key)
                  }
                  onClick={async () => {
                    if (await save(() => setAuditCorrection(tools, active.event, null)))
                      setSelected("");
                  }}
                >
                  Use rules again
                </button>
                <button className={button} onClick={() => setSelected("")}>
                  Cancel correction
                </button>
              </div>
              <p className="text-xs text-muted">
                Only this provider/calendar/event is corrected. Other occurrences and category
                keywords are unchanged.
              </p>
            </div>
          )}
        </div>
      </details>
      <details className="mt-3 rounded-2xl border border-line p-4">
        <summary className="cursor-pointer text-sm font-semibold">
          Weekly category targets · {tools.goals.length}{" "}
          {tools.goals.length === 1 ? "goal" : "goals"}
        </summary>
        <div className="mt-4 space-y-4">
          <p className="text-xs text-muted">
            Monday {week.from.toLocaleDateString()} through now, using loaded eligible events.
            Partial history can undercount progress; overlapping events count separately. Targets
            are optional and never schedule or complete anything.
          </p>
          <ul className="grid max-h-80 gap-3 overflow-y-auto sm:grid-cols-2">
            {tools.goals.map((goal) => {
              const category = categories.find((c) => c.id === goal.categoryId),
                actual = Math.round(week.minutes.get(goal.categoryId) || 0),
                pacing = auditTargetPacing(goal, actual, now);
              return (
                <li key={goal.categoryId} className="rounded-xl bg-[#f5f7f1] p-4">
                  <h4 className="text-sm font-semibold">{category?.name || "Removed category"}</h4>
                  <p className="mt-1 text-xs">
                    {formatMinutes(actual)} / {formatMinutes(goal.minutes)} ·{" "}
                    {goal.kind === "minimum" ? "At least" : "At most"}
                  </p>
                  <progress
                    className="mt-2 h-2 w-full accent-[#b31319]"
                    aria-label={`Weekly progress for ${category?.name || goal.categoryId}`}
                    max={goal.minutes}
                    value={Math.min(actual, goal.minutes)}
                  />
                  <p className="mt-1 text-xs text-muted">
                    {goal.kind === "minimum"
                      ? actual >= goal.minutes
                        ? "Target reached"
                        : formatMinutes(goal.minutes - actual) + " to target"
                      : actual > goal.minutes
                        ? formatMinutes(actual - goal.minutes) + " over limit"
                        : formatMinutes(goal.minutes - actual) + " remaining"}
                  </p>
                  <p className="mt-2 text-xs text-muted">
                    {goal.kind === "minimum"
                      ? pacing.remaining
                        ? `${formatMinutes(pacing.perDay)} per day needed over ${pacing.days} remaining calendar days (including today).`
                        : "Weekly goal reached."
                      : pacing.over
                        ? `${formatMinutes(pacing.over)} above your weekly limit.`
                        : `${formatMinutes(pacing.perDay)} per day average allowance over ${pacing.days} remaining calendar days (including today).`}{" "}
                    Based on loaded elapsed activity, not a schedule.
                  </p>
                  <button
                    className={button + " mt-3"}
                    disabled={busy || !ready}
                    onClick={() =>
                      void save({
                        ...tools,
                        goals: tools.goals.filter((g) => g.categoryId !== goal.categoryId),
                      })
                    }
                  >
                    Remove target for {category?.name || goal.categoryId}
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="grid items-end gap-3 sm:grid-cols-3">
            <label className="text-xs">
              Target category
              <select
                className={field + " mt-1"}
                aria-label="Target category"
                value={goalCategory}
                onChange={(e) => {
                  setGoalCategory(e.target.value);
                  const existing = tools.goals.find((g) => g.categoryId === e.target.value);
                  setGoalHours(existing ? String(existing.minutes / 60) : "");
                  setGoalKind(existing?.kind || "minimum");
                }}
              >
                <option value="">Choose category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              Target direction
              <select
                className={field + " mt-1"}
                aria-label="Target direction"
                value={goalKind}
                onChange={(e) => setGoalKind(e.target.value as "minimum" | "maximum")}
              >
                <option value="minimum">At least</option>
                <option value="maximum">At most</option>
              </select>
            </label>
            <label className="text-xs">
              Weekly hours
              <input
                className={field + " mt-1"}
                type="number"
                min="0.02"
                max="168"
                step="any"
                aria-label="Weekly hours"
                value={goalHours}
                onChange={(e) => setGoalHours(e.target.value)}
              />
            </label>
          </div>
          <button
            className={button}
            disabled={
              !ready ||
              busy ||
              !categories.some((c) => c.id === goalCategory) ||
              !Number.isFinite(Number(goalHours)) ||
              Math.round(Number(goalHours) * 60) < 1 ||
              Number(goalHours) > 168
            }
            onClick={() =>
              void save({
                ...tools,
                goals: [
                  ...tools.goals.filter((g) => g.categoryId !== goalCategory),
                  {
                    categoryId: goalCategory,
                    minutes: Math.round(Number(goalHours) * 60),
                    kind: goalKind,
                  },
                ],
              })
            }
          >
            Save weekly target
          </button>
        </div>
      </details>
      {message && (
        <p role="status" className="mt-3 text-xs">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-xs text-red-700">
          {error}
        </p>
      )}
      <p className="mt-3 text-xs text-muted">
        Corrections & targets:{" "}
        {saveStatus === "synced"
          ? "Account workspace connected; saved changes sync across devices."
          : saveStatus === "conflict"
            ? "Sync conflict — changes remain local. Open Sync Center."
            : saveStatus === "pending"
              ? "Saved locally; account sync needs attention."
              : saveStatus === "saving"
                ? "Syncing…"
                : "Device storage. Connect an account to sync across devices."}
      </p>
    </section>
  );
}
