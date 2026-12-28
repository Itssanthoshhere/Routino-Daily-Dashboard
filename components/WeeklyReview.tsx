"use client";
import { WeeklyPlanning } from "./WorkspacePlanning";
import { weeklyReviewMarkdown } from "@/lib/reviewExport";
import { ReviewExportButton } from "@/components/ReviewExportButton";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  Leaf,
  RotateCcw,
  Timer,
} from "lucide-react";
import { weeklySavedLinks } from "@/lib/savedLinkHistory";
import type { Task, Habit, QuickLink } from "@/types/dashboard";
import type { FocusRecord } from "@/lib/focusWorkspace";
import type { Subscription } from "@/types/subscriptions";
import { focusPreferences } from "@/lib/focusWorkspace";
import { weeklyReview } from "@/lib/weeklyReview";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
import { taskDueDay } from "@/lib/taskDates";

export function WeeklyReview({
  onPlanTasks,
  tasks,
  focusRecords,
  habits,
  subscriptions,
  trackersReady,
  onTasks,
  onHabits,
  onSubscriptions,
  onFocus,
  links = [],
  onSavedLinks,
}: {
  onPlanTasks?: (ids: string[], date: string, baseline: Task[]) => boolean;
  links?: QuickLink[];
  onSavedLinks?: () => void;
  tasks: Task[];
  focusRecords: FocusRecord[];
  habits: Habit[];
  subscriptions: Subscription[];
  trackersReady: boolean;
  onTasks: () => void;
  onHabits: () => void;
  onSubscriptions: () => void;
  onFocus: () => void;
}) {
  const [clock, setClock] = useState<number | null>(null);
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
  const review =
    clock === null ? null : weeklyReview(tasks, focusRecords, habits, subscriptions, new Date());
  const goal = focusPreferences(focusRecords).weeklyGoalMinutes;
  const savedLinks = clock === null ? null : weeklySavedLinks(links, new Date(clock));
  const date = (day: string) =>
    new Date(`${day}T12:00:00`).toLocaleDateString("en", { day: "numeric", month: "short" });
  const button =
    "btn-theme mt-3 inline-flex min-h-11 items-center gap-1.5 self-start rounded-lg border border-line bg-white px-3 py-2 text-[11px] font-semibold";
  const card = "flex min-w-0 flex-col rounded-xl border border-line bg-white p-3.5";
  return (
    <details className="group mb-5 min-w-0 overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center gap-3 rounded-2xl p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/50 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-50 text-sky-700">
          <CalendarRange size={19} aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">Weekly review</span>
          <span className="mt-0.5 block text-[11px] text-muted">
            {review
              ? `${date(review.start)} – ${date(review.today)} · Week so far`
              : "Loading this week…"}
          </span>
        </span>
        <span className="hidden rounded-full border border-line px-2.5 py-1 text-[10px] text-muted sm:block">
          {onPlanTasks ? "Review & plan" : "Read-only"}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      {review && (
        <div className="border-t border-line bg-gradient-to-b from-sky-50/30 to-white p-4 sm:p-5">
          {onPlanTasks && <WeeklyPlanning tasks={tasks} onApply={onPlanTasks} />}
          <ReviewExportButton
            kind="weekly"
            filename={`routino-weekly-review-${review.start}.md`}
            content={() => weeklyReviewMarkdown(review, trackersReady, savedLinks, goal)}
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: "Completed this week", value: review.completed.length, icon: CheckCircle2 },
              { label: "Focus minutes", value: review.minutes, icon: Timer },
              { label: "Habit check-ins", value: review.checkIns, icon: Leaf },
              {
                label: "Renewals · next 7 days",
                value: trackersReady ? review.renewals.length : "—",
                icon: RotateCcw,
              },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="min-w-0 rounded-xl border border-line bg-white p-3">
                <Icon size={14} className="mb-2 text-forest" aria-hidden="true" />
                <p className="break-words text-xl font-semibold text-ink">{value}</p>
                <p className="mt-1 text-[10px] leading-snug text-muted">{label}</p>
              </div>
            ))}
          </div>
          <section
            aria-label="Focus in weekly review"
            className="my-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted"
          >
            <p>
              {review.minutes} minutes across {review.sessions} recorded timer session
              {review.sessions === 1 ? "" : "s"} this week.
            </p>
            <button
              type="button"
              className="btn-theme-quiet min-h-10 rounded-lg px-2 font-semibold text-forest"
              onClick={onFocus}
            >
              Open focus timer <ArrowUpRight size={12} className="inline" aria-hidden="true" />
            </button>
          </section>
          {goal && (
            <section
              aria-label="Weekly focus goal progress"
              className="mb-3 rounded-xl border border-line bg-white p-3 text-xs"
            >
              <p>
                {review.minutes} / {goal} min weekly focus goal ·{" "}
                {Math.max(0, goal - review.minutes)} min remaining
              </p>
              <progress
                aria-label="Weekly focus goal"
                className="mt-2 h-2 w-full accent-forest"
                value={Math.min(goal, review.minutes)}
                max={goal}
              />
            </section>
          )}
          <div className="grid gap-3 md:grid-cols-3">
            <section aria-label="Priorities in weekly review" className={card}>
              <h4 className="text-xs font-semibold text-ink">Reconsider your priorities</h4>
              <div className="mt-3 flex-1 text-[11px]">
                {review.priorities.length ? (
                  <>
                    <ul className="space-y-2">
                      {review.priorities.slice(0, 3).map((task) => (
                        <li key={task.id} className="break-words">
                          <span>{task.title}</span>
                          <span className="mt-0.5 block text-[10px] text-muted">
                            {taskDueDay(task.dueDate) &&
                            isSubscriptionDate(taskDueDay(task.dueDate)) &&
                            taskDueDay(task.dueDate)! < review.today
                              ? "Overdue"
                              : task.priority
                                ? "Priority"
                                : "Due today"}
                            {task.dueDate ? ` · ${taskDueDay(task.dueDate)}` : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {review.priorities.length > 3 && (
                      <p className="mt-2 text-muted">
                        +{review.priorities.length - 3} more in Tasks
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-muted">
                    No unfinished priorities or tasks due through today in loaded records.
                  </p>
                )}
              </div>
              <button type="button" className={button} onClick={onTasks}>
                Review weekly tasks
                <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            </section>
            <section aria-label="Habits in weekly review" className={card}>
              <h4 className="text-xs font-semibold text-ink">Habit consistency</h4>
              <div className="mt-3 flex-1 text-[11px]">
                {review.habitProgress.length ? (
                  <>
                    <ul className="space-y-3">
                      {review.habitProgress
                        .slice(0, 3)
                        .map(({ habit, count, required, weekly, paused }) => (
                          <li key={habit.id}>
                            <p className="break-words font-medium">{habit.name}</p>
                            <p className="mt-1 text-[10px] text-muted">
                              {paused
                                ? "Paused · no target due"
                                : `${count} / ${required} ${weekly ? "weekly target" : "days so far"}`}
                            </p>
                            {!paused && (
                              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-stone-100">
                                <div
                                  className="h-full rounded-full bg-forest/70"
                                  style={{ width: `${Math.min(100, (count / required) * 100)}%` }}
                                />
                              </div>
                            )}
                          </li>
                        ))}
                    </ul>
                    {review.habitProgress.length > 3 && (
                      <p className="mt-2 text-muted">
                        +{review.habitProgress.length - 3} more in Habits
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-muted">No daily or weekly habits in loaded records.</p>
                )}
              </div>
              <button type="button" className={button} onClick={onHabits}>
                Review habits
                <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            </section>
            <section aria-label="Renewals in weekly review" className={card}>
              <h4 className="text-xs font-semibold text-ink">Renewals ahead</h4>
              <p className="mt-1 text-[10px] text-muted">
                {date(review.today)} – {date(review.renewalEnd)} · including today
              </p>
              <div className="mt-3 flex-1 text-[11px]">
                {!trackersReady ? (
                  <p className="text-muted">Loading saved renewal records…</p>
                ) : review.renewals.length ? (
                  <>
                    <ul className="space-y-2">
                      {review.renewals.slice(0, 3).map((plan) => (
                        <li key={plan.id} className="break-words">
                          {plan.name}
                          <span className="mt-0.5 block text-[10px] text-muted">
                            {date(plan.renewalDate)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    {review.renewals.length > 3 && (
                      <p className="mt-2 text-muted">
                        +{review.renewals.length - 3} more in Subscriptions
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-muted">
                    No renewals in the next seven days in loaded records.
                  </p>
                )}
              </div>
              <button type="button" className={button} onClick={onSubscriptions}>
                Review upcoming renewals
                <ArrowUpRight size={12} aria-hidden="true" />
              </button>
            </section>
          </div>
          {savedLinks && (
            <section
              aria-label="Saved links in weekly review"
              className="mt-3 rounded-xl border border-line bg-white p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-xs font-semibold">Saved for Later · This week</h4>
                  <p className="mt-2 text-xs text-muted">
                    {savedLinks.saved} saved · {savedLinks.reviewed} currently reviewed ·{" "}
                    {savedLinks.overdue} overdue reminders
                  </p>
                  <p className="mt-1 text-[10px] text-muted">
                    Recorded dates only. Reopened links are excluded from reviewed totals; legacy
                    dates remain unknown.
                  </p>
                </div>
                {onSavedLinks && (
                  <button type="button" className={button} onClick={onSavedLinks}>
                    Review saved links <ArrowUpRight size={12} />
                  </button>
                )}
              </div>
            </section>
          )}
          <details className="mt-3 text-[10px] text-muted">
            <summary className="min-h-8 cursor-pointer py-2">About this week</summary>
            <p className="mt-1 leading-relaxed">
              Loaded records only, Monday through now in your local timezone. Completed tasks must
              still be checked and have dated completion history; reopened, skipped and undated
              completions are excluded. Focus counts completed timer records, not breaks or calendar
              blocks. Daily habits use unpaused days so far; weekly targets use the full week,
              adjusted for pauses. Paused-day check-ins and days-since counters are excluded.
              Renewals use saved dates for active recurring subscriptions, today through six days
              ahead; overdue renewals remain in the existing reminders. Opening or reviewing this
              panel never changes your records.
            </p>
          </details>
        </div>
      )}
    </details>
  );
}
