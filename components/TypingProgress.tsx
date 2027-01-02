"use client";
import { TypingMilestones } from "@/components/TypingMilestones";
import { useState } from "react";
import { ArrowUpRight, Activity, Timer, Target, Keyboard } from "lucide-react";
import type { Habit } from "@/types/dashboard";
import { sourceProgress, typingSources, type TypingSource } from "@/lib/typingPractice";
import { dailyTypingStats, formatTypingTime, weeklyTypingProgress } from "@/lib/typingStats";
const names: Record<TypingSource, string> = {
  keybr: "Keybr",
  monkeytype: "Monkeytype",
  edclub: "Edclub",
  calendar: "Calendar",
  manual: "Manual",
};
const links: Partial<Record<TypingSource, string>> = {
  keybr: "https://www.keybr.com/profile",
  monkeytype: "https://monkeytype.com/account",
  edclub: "https://www.edclub.com/student/stats",
};
const dateLabel = (day: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(day + "T12:00:00"),
  );
const tabStyle =
  "min-h-11 rounded-xl border px-3 py-2 text-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f1c85a]";

export function TypingProgress({
  habit,
  today,
  month,
  onMonth,
  onImport,
}: {
  habit: Habit;
  today: string;
  month: string;
  onMonth: (month: string) => void;
  onImport: () => void;
}) {
  const [source, setSource] = useState<TypingSource>("keybr"),
    [period, setPeriod] = useState("all"),
    [selectedDay, setSelectedDay] = useState<string | null>(null);
  const sessions = (habit.typingSessions || []).filter((s) => s.date <= today);
  const week = weeklyTypingProgress(sessions, today, source);
  const weekCheckins = new Set(
    habit.completedDates.filter((day) => day >= week.current.start && day <= today),
  ).size;
  const summaries = habit.typingSourceSummaries || [];
  const sourceSessions = sessions.filter((s) => s.source === source);
  const filtered = sourceSessions.filter((s) => period === "all" || s.date.slice(0, 7) === month);
  const totals = sourceProgress(filtered)[0];
  const days = dailyTypingStats(filtered),
    speeds = days.filter((d) => d.wpm !== null);
  const selected = days.find((d) => d.date === selectedDay) || days[days.length - 1];
  const observed = summaries.filter((s) => s.source === source);
  const latestObserved = [...observed].sort((a, b) => b.observedAt.localeCompare(a.observedAt))[0];
  const maxSpeed = Math.max(10, ...speeds.map((d) => d.wpm!));
  const firstDay = days[0]?.date,
    lastDay = days[days.length - 1]?.date;
  const firstTime = firstDay ? Date.parse(firstDay + "T12:00:00Z") : 0,
    lastTime = lastDay ? Date.parse(lastDay + "T12:00:00Z") : 0;
  const x = (day: string) =>
    36 +
    ((Date.parse(day + "T12:00:00Z") - firstTime) / Math.max(86400000, lastTime - firstTime)) * 528;
  const y = (wpm: number) => 150 - (wpm / maxSpeed) * 118;
  const recent = [...filtered]
    .sort((a, b) => (b.timestamp || b.date).localeCompare(a.timestamp || a.date))
    .slice(0, 30);
  const metricCount = (n: number) => `${n.toLocaleString()} ${n === 1 ? "record" : "records"}`;
  return (
    <section
      aria-label="Imported typing progress"
      className="overflow-hidden rounded-2xl border border-[#3e4248] bg-[#24272c] text-[#ece8df] shadow-lg"
    >
      <section aria-label="Typing weekly progress" className="border-b border-[#40444c] p-4 sm:p-6">
        <h4 className="text-sm font-semibold">This week · {names[source]} sessions</h4>
        <p className="mt-1 text-xs text-[#f1c85a]">
          {weekCheckins} habit check-in {weekCheckins === 1 ? "day" : "days"} across all sources
        </p>
        <p className="mt-1 text-[11px] text-[#b7b9bf]">
          Monday through today ({week.current.start}–{today}), compared with the same weekdays last
          week. Session metrics use individual imported records; habit check-ins are tracked
          separately.
        </p>
        <dl className="mt-3 grid grid-cols-3 gap-3">
          <div>
            <dt className="text-[10px] text-[#b7b9bf]">Imported session days</dt>
            <dd className="mt-1 font-mono text-xl text-[#f1c85a]">{week.current.days}</dd>
          </div>
          <div>
            <dt className="text-[10px] text-[#b7b9bf]">Recorded time</dt>
            <dd className="mt-1 font-mono text-xl">
              {week.current.timed ? formatTypingTime(week.current.seconds) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] text-[#b7b9bf]">WPM change</dt>
            <dd className="mt-1 font-mono text-xl">
              {week.change === null
                ? "—"
                : `${week.change >= 0 ? "+" : ""}${week.change.toFixed(1)}`}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-[10px] text-[#b7b9bf]">
          {week.current.records} {week.current.records === 1 ? "session" : "sessions"} this week ·
          Time available for {week.current.timed}; WPM for {week.current.wpmCount}.{" "}
          {week.change === null
            ? "Both weeks need WPM records for a comparison."
            : `Average ${week.current.wpm!.toFixed(1)} vs ${week.previous.wpm!.toFixed(1)} WPM.`}{" "}
          Website snapshots are shown separately below because they are not dated individual
          sessions.
        </p>
        {latestObserved && (
          <article
            aria-label={`Latest saved ${names[source]} website snapshot`}
            className="mt-4 rounded-xl border border-[#6d6340] bg-[#302e28] p-3 sm:p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-xs font-semibold text-[#f1c85a]">
                Latest saved website snapshot · {latestObserved.scope}
              </h5>
              <span className="text-[10px] text-[#c4c6cc]">
                {new Intl.DateTimeFormat("en-IN", {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(latestObserved.observedAt))}
              </span>
            </div>
            <dl className="mt-3 grid grid-cols-3 gap-2">
              <div>
                <dt className="text-[10px] text-[#b7b9bf]">Reported WPM</dt>
                <dd className="mt-1 font-mono text-lg text-[#f1c85a]">
                  {latestObserved.wpm === undefined ? "—" : latestObserved.wpm}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-[#b7b9bf]">Reported accuracy</dt>
                <dd className="mt-1 font-mono text-lg">
                  {latestObserved.accuracy === undefined ? "—" : `${latestObserved.accuracy}%`}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] text-[#b7b9bf]">Reported total time</dt>
                <dd className="mt-1 font-mono text-lg">
                  {latestObserved.durationSeconds === undefined
                    ? "—"
                    : formatTypingTime(latestObserved.durationSeconds)}
                </dd>
              </div>
            </dl>
            <p className="mt-2 text-[10px] leading-relaxed text-[#b7b9bf]">
              This is the figure Edclub reported for this layout, not a weekly average. The{" "}
              {weekCheckins} habit check-in {weekCheckins === 1 ? "day is" : "days are"} counted
              separately above.
            </p>
          </article>
        )}
      </section>
      <div className="border-b border-[#40444c] p-4 sm:p-6">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="mb-2 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#f1c85a]">
              <Keyboard size={14} /> Your typing archive
            </div>
            <h4 className="text-xl font-semibold tracking-tight">
              A little faster. A little steadier.
            </h4>
            <p className="mt-1 text-xs text-[#b7b9bf]">Saved performance, one source at a time.</p>
          </div>
          <button
            type="button"
            className={tabStyle + " border-[#555b66] text-[#f1c85a] hover:bg-[#34383f]"}
            onClick={onImport}
          >
            Import records <ArrowUpRight size={12} className="ml-1 inline" />
          </button>
        </div>
        <div role="group" aria-label="Progress source" className="flex flex-wrap gap-2">
          {typingSources
            .filter(
              (s) =>
                ["keybr", "monkeytype", "edclub"].includes(s) ||
                sessions.some((r) => r.source === s) ||
                summaries.some((r) => r.source === s),
            )
            .map((s) => {
              const count = sessions.filter((r) => r.source === s).length;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={source === s}
                  className={
                    tabStyle +
                    (source === s
                      ? " border-[#f1c85a] bg-[#f1c85a] font-semibold text-[#24272c]"
                      : " border-[#50555e] text-[#d0d1d6] hover:bg-[#34383f]")
                  }
                  onClick={() => {
                    setSource(s);
                    setSelectedDay(null);
                  }}
                >
                  {names[s]}{" "}
                  <span className="ml-1 font-mono text-[10px]">
                    {count
                      ? count.toLocaleString()
                      : summaries.some((r) => r.source === s)
                        ? "snapshot"
                        : "—"}
                  </span>
                </button>
              );
            })}
        </div>
      </div>
      <TypingMilestones habit={habit} today={today} source={source} sourceName={names[source]} />
      <div className="space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h5 className="text-sm font-semibold">{names[source]} performance</h5>
            <p className="mt-1 text-[11px] text-[#b7b9bf]">
              {firstDay && lastDay
                ? `${dateLabel(firstDay)} – ${dateLabel(lastDay)}`
                : "No imported sessions in this view"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="text-[10px] text-[#b7b9bf]">
              Progress period
              <select
                value={period}
                onChange={(e) => {
                  setPeriod(e.target.value);
                  setSelectedDay(null);
                }}
                className="mt-1 block min-h-11 max-w-full rounded-lg border border-[#50555e] bg-[#2d3138] px-2 text-xs text-[#ece8df]"
              >
                <option value="all">All imported records</option>
                <option value="month">Selected month</option>
              </select>
            </label>
            {period === "month" && (
              <label className="text-[10px] text-[#b7b9bf]">
                Progress month
                <input
                  type="month"
                  min="1000-01"
                  max={today.slice(0, 7)}
                  value={month}
                  onChange={(e) => {
                    if (
                      /^\d{4}-\d{2}$/.test(e.target.value) &&
                      e.target.value >= "1000-01" &&
                      e.target.value <= today.slice(0, 7)
                    ) {
                      onMonth(e.target.value);
                      setSelectedDay(null);
                    }
                  }}
                  className="mt-1 block min-h-11 max-w-full rounded-lg border border-[#50555e] bg-[#2d3138] px-2 text-xs text-[#ece8df] [color-scheme:dark]"
                />
              </label>
            )}
          </div>
        </div>
        {totals ? (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#424750] bg-[#2d3138] p-3 sm:p-4">
                <dt className="flex items-center gap-1.5 text-[10px] text-[#b7b9bf]">
                  <Activity size={12} />
                  Average WPM
                </dt>
                <dd className="mt-3 font-mono text-3xl font-medium tracking-tight text-[#f1c85a] sm:text-4xl">
                  {totals.wpm ? totals.wpm.value.toFixed(1) : "—"}
                </dd>
                <dd className="mt-2 text-[10px] text-[#b7b9bf]">
                  {totals.wpm ? metricCount(totals.wpm.count) : "Not provided"}
                </dd>
              </div>
              <div className="rounded-xl border border-[#424750] bg-[#2d3138] p-3 sm:p-4">
                <dt className="flex items-center gap-1.5 text-[10px] text-[#b7b9bf]">
                  <Target size={12} />
                  Average accuracy
                </dt>
                <dd className="mt-3 font-mono text-3xl font-medium tracking-tight text-[#d3dfc7] sm:text-4xl">
                  {totals.accuracy ? `${totals.accuracy.value.toFixed(1)}%` : "—"}
                </dd>
                <dd className="mt-2 text-[10px] text-[#b7b9bf]">
                  {totals.accuracy ? metricCount(totals.accuracy.count) : "Not provided"}
                </dd>
              </div>
              <div className="col-span-2 rounded-xl border border-[#424750] bg-[#2d3138] p-3 sm:col-span-1 sm:p-4">
                <dt className="flex items-center gap-1.5 text-[10px] text-[#b7b9bf]">
                  <Timer size={12} />
                  Practice time
                </dt>
                <dd className="mt-3 font-mono text-3xl font-medium tracking-tight sm:text-4xl">
                  {totals.timed ? formatTypingTime(totals.seconds) : "—"}
                </dd>
                <dd className="mt-2 text-[10px] text-[#b7b9bf]">
                  {totals.timed
                    ? `${(totals.seconds / 60).toFixed(1)} min · ${metricCount(totals.timed)}`
                    : "Not provided"}
                </dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-[11px] text-[#c4c6cc]">
              <span>{metricCount(totals.count)}</span>
              <span>{totals.days} practice days</span>
              <span>{speeds.length} days with WPM</span>
            </div>
            <div className="rounded-xl border border-[#424750] bg-[#292d33] p-3">
              <div className="flex items-center justify-between gap-2">
                <h6 className="text-xs font-semibold">Daily rhythm</h6>
                <span className="font-mono text-[10px] text-[#b7b9bf]">daily mean · WPM</span>
              </div>
              {speeds.length ? (
                <svg
                  viewBox="0 0 600 190"
                  role="img"
                  aria-label={`${names[source]} daily WPM chart; ${speeds.length} recorded days`}
                  className="mt-2 w-full"
                >
                  <title>
                    Daily WPM averages for {names[source]}; blank dates have no recorded WPM
                  </title>
                  {[0, 0.5, 1].map((t) => (
                    <g key={t}>
                      <line
                        x1="36"
                        x2="564"
                        y1={y(t * maxSpeed)}
                        y2={y(t * maxSpeed)}
                        stroke="#484d56"
                        strokeDasharray="3 5"
                      />
                      <text
                        x="28"
                        y={y(t * maxSpeed) + 3}
                        fill="#b7b9bf"
                        textAnchor="end"
                        fontSize="9"
                      >
                        {Math.round(t * maxSpeed)}
                      </text>
                    </g>
                  ))}
                  {speeds.map((d) => (
                    <g key={d.date}>
                      <line
                        x1={x(d.date)}
                        x2={x(d.date)}
                        y1={y(0)}
                        y2={y(d.wpm!)}
                        stroke="#f1c85a"
                        strokeOpacity="0.28"
                        strokeWidth="2"
                      />
                      <circle
                        cx={x(d.date)}
                        cy={y(d.wpm!)}
                        r={days.length < 10 ? 4 : 2}
                        fill="#f1c85a"
                      >
                        <title>
                          {d.date}: {d.wpm!.toFixed(1)} WPM · {d.count} records
                        </title>
                      </circle>
                    </g>
                  ))}
                  <text x="36" y="177" fill="#b7b9bf" fontSize="9">
                    {firstDay}
                  </text>
                  <text x="564" y="177" fill="#b7b9bf" textAnchor="end" fontSize="9">
                    {lastDay}
                  </text>
                </svg>
              ) : (
                <p className="py-6 text-xs text-[#b7b9bf]">
                  These records contain check-in dates but no WPM values.
                </p>
              )}
              <label className="mt-2 block text-[10px] text-[#b7b9bf]">
                Inspect a practice day
                <select
                  className="mt-1 block min-h-11 w-full rounded-lg border border-[#50555e] bg-[#2d3138] px-2 text-xs text-[#ece8df]"
                  value={selected?.date || ""}
                  onChange={(e) => setSelectedDay(e.target.value)}
                >
                  {[...days].reverse().map((d) => (
                    <option key={d.date} value={d.date}>
                      {dateLabel(d.date)} · {d.count} records
                    </option>
                  ))}
                </select>
              </label>
              {selected && (
                <p
                  role="status"
                  className="mt-3 font-mono text-[11px] leading-relaxed text-[#ece8df]"
                >
                  {selected.wpm === null ? "WPM unavailable" : `${selected.wpm.toFixed(1)} WPM`} ·{" "}
                  {selected.accuracy === null
                    ? "Accuracy unavailable"
                    : `${selected.accuracy.toFixed(1)}% accuracy`}{" "}
                  · {selected.timed ? formatTypingTime(selected.seconds) : "Time unavailable"}
                </p>
              )}
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-[#555b66] p-5 text-xs leading-relaxed text-[#c4c6cc]">
            {sourceSessions.length
              ? "No sessions in the selected month. Choose All imported records to see saved history."
              : observed.length
                ? "Website summaries are available below. No individual sessions have been imported for this source."
                : `No ${names[source]} records saved yet. Use Import records to add a file.`}
          </div>
        )}
        {observed.length > 0 && (
          <section aria-label={`${names[source]} website snapshots`} className="space-y-3">
            <div>
              <h6 className="text-sm font-semibold">From your website stats</h6>
              <p className="mt-1 text-[11px] leading-relaxed text-[#b7b9bf]">
                Dated snapshots, separate from session averages and month filters. The website may
                use different periods for its totals and speed.
              </p>
            </div>
            {observed.map((s) => (
              <article key={s.id} className="rounded-xl border border-[#535b69] bg-[#303640] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h6 className="font-semibold">{s.scope}</h6>
                  <span className="rounded-full bg-[#3e4653] px-2 py-1 font-mono text-[9px] text-[#e0d4ae]">
                    Website snapshot
                  </span>
                </div>
                <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div>
                    <dt className="text-[10px] text-[#c4c6cc]">Reported speed</dt>
                    <dd className="mt-1 font-mono text-2xl text-[#f1c85a]">
                      {s.wpm === undefined ? "—" : `${s.wpm} WPM`}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] text-[#c4c6cc]">Reported accuracy</dt>
                    <dd className="mt-1 font-mono text-2xl">
                      {s.accuracy === undefined ? "—" : `${s.accuracy}%`}
                    </dd>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <dt className="text-[10px] text-[#c4c6cc]">Reported total time</dt>
                    <dd className="mt-1 font-mono text-2xl">
                      {s.durationSeconds === undefined ? "—" : formatTypingTime(s.durationSeconds)}
                    </dd>
                  </div>
                </dl>
                <p className="mt-4 text-[10px] text-[#b7b9bf]">
                  Observed{" "}
                  {new Intl.DateTimeFormat("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(s.observedAt))}{" "}
                  · {s.periodLabel}
                </p>
              </article>
            ))}
          </section>
        )}
        <details className="text-[11px] text-[#c4c6cc]">
          <summary className="min-h-11 cursor-pointer py-3">Coverage & calculation notes</summary>
          <p className="leading-relaxed">
            Averages use available metrics, equally weighted per imported record. Time is summed
            recorded practice time. Days count once per source. Imports can cover only part of a
            website’s history. Website snapshots are source-reported summaries, not reconstructed
            sessions; no snapshot is included in the WPM chart or session averages.
          </p>
          {totals && (
            <p className="mt-2">
              Metric coverage: WPM {totals.wpm?.count || 0}/{totals.count}, accuracy{" "}
              {totals.accuracy?.count || 0}/{totals.count}, time {totals.timed}/{totals.count}.
            </p>
          )}
        </details>
        {recent.length > 0 && (
          <details className="border-t border-[#424750] text-[11px]">
            <summary className="min-h-11 cursor-pointer py-3 text-[#c4c6cc]">
              Recent imported records
            </summary>
            <ul className="max-h-64 space-y-2 overflow-y-auto">
              {recent.map((s) => (
                <li
                  key={s.id}
                  className="border-b border-[#424750] py-2 font-mono leading-relaxed text-[#c4c6cc]"
                >
                  {dateLabel(s.date)} · {s.wpm === undefined ? "WPM unavailable" : `${s.wpm} WPM`} ·{" "}
                  {s.accuracy === undefined ? "accuracy unavailable" : `${s.accuracy}%`} ·{" "}
                  {s.durationSeconds === undefined
                    ? "time unavailable"
                    : formatTypingTime(s.durationSeconds)}
                </li>
              ))}
            </ul>
          </details>
        )}
        {links[source] && (
          <a
            href={links[source]}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-[#f1c85a] underline-offset-4 hover:underline"
          >
            Open {names[source]} stats <ArrowUpRight size={13} />
          </a>
        )}
      </div>
    </section>
  );
}
