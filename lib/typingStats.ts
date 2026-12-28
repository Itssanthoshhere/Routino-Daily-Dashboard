import type { TypingSession, TypingSource } from "@/lib/typingPractice";
import { typingSources } from "@/lib/typingPractice";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export type TypingSourceSummary = {
  id: string;
  source: TypingSource;
  scope: string;
  observedAt: string;
  periodLabel: string;
  durationSeconds?: number;
  wpm?: number;
  accuracy?: number;
};
const metric = (n: unknown, max: number) =>
  n === undefined || (typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= max);
export function validTypingSummaries(value: unknown) {
  return (
    value === undefined ||
    (Array.isArray(value) &&
      value.length <= 50 &&
      new Set(value.map((s) => s?.id)).size === value.length &&
      value.every(
        (s) =>
          s &&
          typeof s.id === "string" &&
          s.id.length > 0 &&
          s.id.length <= 100 &&
          typingSources.includes(s.source) &&
          typeof s.scope === "string" &&
          s.scope.trim().length > 0 &&
          s.scope.length <= 80 &&
          typeof s.periodLabel === "string" &&
          s.periodLabel.length > 0 &&
          s.periodLabel.length <= 120 &&
          typeof s.observedAt === "string" &&
          /^\d{4}-\d{2}-\d{2}T/.test(s.observedAt) &&
          isSubscriptionDate(s.observedAt.slice(0, 10)) &&
          Number.isFinite(Date.parse(s.observedAt)) &&
          metric(s.durationSeconds, 1000000000) &&
          metric(s.wpm, 1000) &&
          metric(s.accuracy, 100),
      ))
  );
}
export function dailyTypingStats(sessions: TypingSession[]) {
  const days = new Map<string, TypingSession[]>();
  for (const session of sessions) {
    const rows = days.get(session.date) || [];
    rows.push(session);
    days.set(session.date, rows);
  }
  return Array.from(days.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, rows]) => {
      const speeds = rows.flatMap((r) => (r.wpm === undefined ? [] : [r.wpm]));
      const accuracy = rows.flatMap((r) => (r.accuracy === undefined ? [] : [r.accuracy]));
      return {
        date,
        count: rows.length,
        wpm: speeds.length ? speeds.reduce((a, b) => a + b, 0) / speeds.length : null,
        accuracy: accuracy.length ? accuracy.reduce((a, b) => a + b, 0) / accuracy.length : null,
        seconds: rows.reduce((n, r) => n + (r.durationSeconds || 0), 0),
        timed: rows.filter((r) => r.durationSeconds !== undefined).length,
      };
    });
}
export function formatTypingTime(seconds: number) {
  const minutes = Math.floor(seconds / 60),
    hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : minutes ? `${minutes}m` : `${Math.floor(seconds)}s`;
}

/** Compare Monday-to-today with the same weekdays last week, per source. */
export function weeklyTypingProgress(
  sessions: TypingSession[],
  today: string,
  source: TypingSource,
) {
  const date = new Date(today + "T12:00:00Z"),
    offset = (date.getUTCDay() + 6) % 7;
  const day = (delta: number) =>
    new Date(date.getTime() + delta * 86400000).toISOString().slice(0, 10);
  const summarize = (start: string, end: string) => {
    const rows = sessions.filter(
        (row) => row.source === source && row.date >= start && row.date <= end,
      ),
      speeds = rows.flatMap((row) => (row.wpm === undefined ? [] : [row.wpm]));
    return {
      start,
      end,
      days: new Set(rows.map((row) => row.date)).size,
      seconds: rows.reduce((n, row) => n + (row.durationSeconds || 0), 0),
      timed: rows.filter((row) => row.durationSeconds !== undefined).length,
      records: rows.length,
      wpm: speeds.length ? speeds.reduce((a, b) => a + b, 0) / speeds.length : null,
      wpmCount: speeds.length,
    };
  };
  const current = summarize(day(-offset), today),
    previous = summarize(day(-offset - 7), day(-7));
  return {
    current,
    previous,
    change: current.wpm === null || previous.wpm === null ? null : current.wpm - previous.wpm,
  };
}
