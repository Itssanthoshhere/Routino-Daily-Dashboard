import type { Task, Habit } from "@/types/dashboard";
import type { TrackerExpenseJournal } from "@/types/trackers";
import { validFocusRecord, type FocusRecord, type FocusSession } from "@/lib/focusWorkspace";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
import { journalMonth } from "@/lib/journalMonth";
import { localDay } from "@/lib/taskDates";
export function monthlyReview(
  tasks: Task[],
  focus: FocusRecord[],
  habits: Habit[],
  journals: Record<string, TrackerExpenseJournal>,
  month: string,
  now = new Date(),
) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || month > localDay(now).slice(0, 7)) return null;
  const start = new Date(`${month}-01T00:00:00`),
    next = new Date(start);
  next.setMonth(next.getMonth() + 1);
  const until = Math.min(next.getTime() - 1, now.getTime());
  const inRange = (at: number) => Number.isFinite(at) && at >= start.getTime() && at <= until;
  const completed = Array.from(
    new Map(
      tasks
        .filter(
          (t) =>
            t.checked &&
            !t.skipped &&
            t.activity?.some((a) => a.action === "Completed" && inRange(a.at)),
        )
        .map((t) => [t.id, t]),
    ).values(),
  ).length;
  const sessions = Array.from(
    new Map(
      focus
        .filter(
          (r): r is FocusSession =>
            r.kind === "session" && validFocusRecord(r) && inRange(Date.parse(r.completedAt)),
        )
        .map((r) => [r.id, r]),
    ).values(),
  );
  const checkins = habits
    .filter((h) => h.trackingMode !== "days-since")
    .reduce(
      (sum, h) =>
        sum +
        new Set(
          h.completedDates.filter(
            (d) => isSubscriptionDate(d) && d.slice(0, 7) === month && d <= localDay(now),
          ),
        ).size,
      0,
    );
  const spending = Object.entries(journals)
    .filter(([, j]) => j.year === Number(month.slice(0, 4)))
    .map(([key, j]) => {
      const rows = j.expenses.filter(
        (e) => journalMonth(e) === Number(month.slice(5)) && Number.isFinite(e.amount),
      );
      return {
        key,
        title: j.title,
        status: j.journalSync || "loaded",
        summaryStatus: j.summarySync || "loaded",
        rows: rows.length,
        amount: rows.reduce((sum, e) => sum + e.amount, 0),
        summary: j.sheetSummary?.months.find((m) => m.month === Number(month.slice(5)))?.amount,
      };
    });
  return {
    completed,
    sessions: sessions.length,
    minutes: sessions.reduce((sum, r) => sum + r.minutes, 0),
    checkins,
    spending,
  };
}
