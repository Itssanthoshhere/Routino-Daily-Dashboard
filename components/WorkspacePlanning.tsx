"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight, CheckCheck, ChevronDown, ListTodo } from "lucide-react";
import type { Task } from "@/types/dashboard";
import type { UnifiedReminder } from "@/lib/unifiedReminders";
import { todayQueue, weeklyPlanning } from "@/lib/workspacePlanning";
const button =
  "btn-theme min-h-11 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold disabled:opacity-40";
export function TodayQueue({
  items,
  tasks,
  today,
  trackersReady,
  onOpen,
}: {
  items: UnifiedReminder[];
  tasks: Task[];
  today: string;
  trackersReady: boolean;
  onOpen: (row: UnifiedReminder) => void;
}) {
  const [limit, setLimit] = useState(5);
  const rows = todayQueue(items, tasks, today);
  const overdue = rows.filter((row) => row.date < today).length;
  return (
    <details
      role="region"
      aria-label="Today queue"
      className="today-queue group rounded-2xl border border-line bg-white shadow-sm"
    >
      <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl p-4 transition-colors hover:bg-stone-50 sm:px-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/5 text-forest">
          <ListTodo size={19} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Today queue</span>
          <span className="mt-0.5 block text-[11px] text-muted">What needs your attention</span>
        </span>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1.5 text-[10px] font-semibold ${overdue ? "bg-amber-50 text-amber-900" : "bg-stone-100 text-muted"}`}
        >
          {rows.length} due<span className="sr-only"> or overdue</span>
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="border-t border-line px-4 pb-4 sm:px-5">
        <div className="my-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] text-muted">Tasks, follow-ups, saved links &amp; renewals</p>
          {rows.length > 0 && (
            <p className="text-[10px] font-medium text-muted">
              {rows.length - overdue} today
              {overdue > 0 && <span className="ml-2 text-amber-800">{overdue} overdue</span>}
            </p>
          )}
        </div>
        {!trackersReady && (
          <p
            role="status"
            className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-900"
          >
            Renewal records are still loading.
          </p>
        )}
        {rows.length > 0 ? (
          <>
            <ul className="max-h-80 space-y-2 overflow-y-auto overscroll-contain p-1 -mx-1">
              {rows.slice(0, limit).map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-start gap-3 rounded-xl border border-line p-3 text-left text-xs transition hover:border-forest/20 hover:bg-forest/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                    onClick={() => onOpen(row)}
                  >
                    <span
                      className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${row.date < today ? "bg-amber-500" : "bg-forest"}`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <strong className="block break-words font-semibold text-ink">
                        {row.title}
                      </strong>
                      <span className="mt-1 block text-[10px] text-muted">
                        {row.date} · {row.kind}
                      </span>
                      {row.detail && (
                        <span className="mt-1 block break-words text-[11px] leading-relaxed text-muted">
                          {row.detail}
                        </span>
                      )}
                    </span>
                    <span
                      className={`shrink-0 rounded-md px-2 py-1 text-[9px] font-semibold ${row.date < today ? "bg-amber-50 text-amber-900" : "bg-stone-100 text-muted"}`}
                    >
                      {row.date < today ? "Overdue" : "Today"}
                    </span>
                    <ArrowUpRight
                      size={14}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-muted"
                    />
                  </button>
                </li>
              ))}
            </ul>
            {rows.length > limit && (
              <button
                type="button"
                className={button + " mt-3"}
                onClick={() => setLimit(limit + 10)}
              >
                Show more due items ({rows.length - limit})
              </button>
            )}
            <p className="mt-3 text-[10px] leading-relaxed text-muted">
              Open a record to act in its existing section. Reminder snoozes keep source deadlines
              here.
            </p>
          </>
        ) : (
          <div className="flex items-center gap-3 rounded-xl bg-stone-50 px-4 py-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white text-[#5e7e68]">
              <CheckCheck size={19} aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-ink">Nothing due in loaded records</p>
              <p className="mt-1 text-[11px] leading-relaxed text-muted">
                Due and overdue items will appear here when there’s something to follow up.
              </p>
            </div>
          </div>
        )}
      </div>
    </details>
  );
}
export function WeeklyPlanning({
  tasks,
  onApply,
}: {
  tasks: Task[];
  onApply: (ids: string[], date: string, baseline: Task[]) => boolean;
}) {
  const [clock, setClock] = useState<number | null>(null),
    [selected, setSelected] = useState<string[]>([]),
    [chosenDate, setChosenDate] = useState(""),
    [preview, setPreview] = useState<{ key: string; tasks: Task[] } | null>(null),
    [message, setMessage] = useState("");
  useEffect(() => {
    const update = () => setClock(Date.now());
    update();
    const timer = setInterval(update, 60000);
    window.addEventListener("focus", update);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", update);
    };
  }, []);
  if (clock === null) return null;
  const plan = weeklyPlanning(tasks, new Date(clock));
  const date = chosenDate || plan.from;
  const chosen = plan.carry.filter((task) => selected.includes(task.id));
  const key = JSON.stringify([chosen, date, plan.from, plan.through]);
  return (
    <details
      role="region"
      aria-label="Weekly planning preview"
      className="mt-4 rounded-xl border border-line bg-white p-3"
    >
      <summary className="cursor-pointer py-2 text-sm font-semibold">
        Plan next week · {plan.from} – {plan.through}
      </summary>
      <p className="my-2 text-xs text-muted">
        Choose unfinished work to move. Nothing changes until you confirm. Upcoming deadlines stay
        unchanged unless edited in Tasks.
      </p>
      <h4 className="mt-3 text-xs font-semibold">Consider carrying forward</h4>
      <ul className="my-2 max-h-60 divide-y divide-line overflow-auto">
        {plan.carry.map((task) => (
          <li key={task.id}>
            <label className="flex min-h-11 items-start gap-2 py-2 text-xs">
              <input
                type="checkbox"
                aria-label={`Carry forward ${task.title}`}
                checked={selected.includes(task.id)}
                onChange={(e) => {
                  setSelected((ids) =>
                    e.target.checked ? [...ids, task.id] : ids.filter((id) => id !== task.id),
                  );
                  setPreview(null);
                }}
              />
              <span className="min-w-0 break-words">
                {task.title}
                <span className="mt-1 block text-muted">
                  {task.dueDate || "Undated"}
                  {task.priority ? " · Priority" : ""}
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {!plan.carry.length && (
        <p className="text-xs text-muted">No unfinished work to carry forward in loaded records.</p>
      )}
      <h4 className="mt-3 text-xs font-semibold">Already due next week</h4>
      <ul className="my-2 max-h-40 overflow-auto text-xs">
        {plan.upcoming.map((task) => (
          <li key={task.id} className="break-words py-1">
            {task.title} · {task.dueDate}
          </li>
        ))}
      </ul>
      {!plan.upcoming.length && (
        <p className="text-xs text-muted">No tasks already dated in that week.</p>
      )}
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="text-xs">
          Carry-forward date
          <input
            aria-label="Carry-forward date"
            type="date"
            min={plan.from}
            max={plan.through}
            value={date}
            onChange={(e) => {
              setChosenDate(e.target.value);
              setPreview(null);
            }}
            className="mt-1 block min-h-11 rounded-xl border border-line bg-white px-3"
          />
        </label>
        <button
          type="button"
          className={button}
          disabled={!chosen.length || date < plan.from || date > plan.through}
          onClick={() => {
            setPreview({ key, tasks: structuredClone(chosen) });
            setMessage("");
          }}
        >
          Preview carry-forward ({chosen.length})
        </button>
      </div>
      {preview && preview.key !== key && (
        <p role="status" className="mt-2 text-xs text-amber-800">
          Tasks changed. Review and preview again.
        </p>
      )}
      {preview?.key === key && (
        <section
          aria-label="Confirm weekly plan"
          className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs"
        >
          <p>
            Move {chosen.length} unfinished task{chosen.length === 1 ? "" : "s"} to {date}:
          </p>
          <ul className="my-2 max-h-40 overflow-auto">
            {chosen.map((task) => (
              <li key={task.id} className="break-words py-1">
                {task.title} · {task.dueDate || "Undated"} → {date}
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={button}
              onClick={() => {
                if (
                  onApply(
                    chosen.map((task) => task.id),
                    date,
                    preview.tasks,
                  )
                ) {
                  setSelected([]);
                  setMessage("Plan applied. Use Undo history to reverse supported task changes.");
                } else setMessage("Plan was not applied. Review task changes and sync status.");
                setPreview(null);
              }}
            >
              Confirm carry-forward
            </button>
            <button type="button" className={button} onClick={() => setPreview(null)}>
              Cancel planning
            </button>
          </div>
        </section>
      )}
      {message && (
        <p role="status" className="mt-2 text-xs text-muted">
          {message}
        </p>
      )}
    </details>
  );
}
