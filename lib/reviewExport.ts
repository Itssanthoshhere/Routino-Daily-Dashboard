import type { weeklyReview } from "@/lib/weeklyReview";
import type { monthlyReview } from "@/lib/monthlyReview";
import type { weeklySavedLinks } from "@/lib/savedLinkHistory";
const text = (value: string) =>
  value.replace(/[\r\n]+/g, " ").replace(/([\\`*_{}\[\]<>#+!|])/g, "\\$1");
export function weeklyReviewMarkdown(
  review: ReturnType<typeof weeklyReview>,
  ready: boolean,
  saved: ReturnType<typeof weeklySavedLinks> | null,
  goal?: number,
) {
  return [
    `# Weekly review · ${review.start} – ${review.today}`,
    "",
    "Loaded records only, Monday through now in the local timezone. Read-only snapshot.",
    "",
    `- Dated completed tasks: ${review.completed.length}`,
    `- Recorded focus minutes: ${review.minutes}`,
    `- Completed timer sessions: ${review.sessions}`,
    `- Habit check-ins: ${review.checkIns}`,
    `- Renewals · next 7 days: ${ready ? review.renewals.length : "Unavailable while tracker records load"}`,
    ...(goal ? [`- Weekly focus goal: ${goal} minutes`] : []),
    "",
    "## Dated completed tasks",
    ...review.completed.map((t) => `- ${text(t.title)}`),
    "",
    "## Unfinished priorities",
    ...review.priorities.map((t) => `- ${text(t.title)} · ${text(t.dueDate || "No due date")}`),
    "",
    "## Active habit progress",
    ...review.habitProgress.map(
      (r) =>
        `- ${text(r.habit.name)}: ${r.count} / ${r.required} ${r.weekly ? "weekly target" : "days so far"}${r.paused ? " · paused / no target due" : ""}`,
    ),
    "",
    `## Renewals · ${review.today} – ${review.renewalEnd}`,
    ...(ready
      ? review.renewals.map((r) => `- ${text(r.name)} · ${r.renewalDate}`)
      : ["Tracker records are still loading."]),
    ...(saved
      ? [
          "",
          "## Saved for Later",
          `- ${saved.saved} saved this week`,
          `- ${saved.reviewed} currently reviewed this week`,
          `- ${saved.overdue} overdue reminders`,
          "Recorded timestamps only; reopened links excluded from reviewed totals. Legacy dates remain unknown.",
        ]
      : []),
    "",
    "## Counting notes",
    "Completed tasks must still be checked, not skipped, and have dated completion history. Reopened, deleted and undated completions are excluded. Focus counts valid unique completed sessions, not calendar blocks or breaks. Active habits use current schedules and unpaused dates; days-since counters and archived habits are excluded. Weekly targets use the full current week adjusted for pauses. Renewals use saved active recurring plan dates; missing history is not reconstructed.",
    "",
  ].join("\n");
}
export function monthlyReviewMarkdown(
  review: NonNullable<ReturnType<typeof monthlyReview>>,
  month: string,
) {
  return [
    `# Monthly review · ${month}`,
    "",
    "Read-only loaded records. Activity uses the local month through now.",
    "",
    `- Dated completed tasks: ${review.completed}`,
    `- Recorded focus minutes: ${review.minutes}`,
    `- Completed timer sessions: ${review.sessions}`,
    `- Recorded habit check-ins: ${review.checkins}`,
    "",
    "## Spending by journal · INR",
    "Ledger debits only; credits excluded. Journals remain separate to avoid double counting. Summary pivot figures are separate source values, not replacements for ledger totals.",
    ...review.spending.flatMap((r) => [
      "",
      `### ${text(r.title)}`,
      r.status === "unavailable"
        ? "Ledger unavailable"
        : r.rows
          ? `Ledger: INR ${r.amount.toFixed(2)} · ${r.rows} rows · ${r.status}`
          : "No dated ledger rows loaded",
      ...(r.summary !== undefined
        ? [`Summary sheet month: INR ${r.summary.toFixed(2)} · ${r.summaryStatus}`]
        : []),
    ]),
    ...(!review.spending.length ? ["No journals loaded for this year."] : []),
    "",
    "## Counting notes",
    "Task counts require dated completion activity and tasks that remain checked; reopened, skipped, deleted and undated records are excluded. Focus counts valid unique completed timer records, not calendar blocks or breaks. Habits count recorded unique dates, including archived and off-schedule check-ins; days-since counters are excluded. Earlier targets and deleted or unloaded history are not reconstructed. Current-month ledger totals include any future-dated rows already recorded in that month. Summary pivots can use different ranges or filters.",
    "",
  ].join("\n");
}
