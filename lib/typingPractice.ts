import type { Habit } from "@/types/dashboard";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
import { pauseAwareStreak, weeklyHabitStreak } from "@/lib/habitTargets";

export const typingSources = ["keybr", "monkeytype", "edclub", "calendar", "manual"] as const;
export type TypingSource = (typeof typingSources)[number];
export type TypingSession = {
  id: string;
  source: TypingSource;
  date: string;
  timestamp?: string;
  wpm?: number;
  accuracy?: number;
  durationSeconds?: number;
};
const finite = (v: unknown, max: number) =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max;
export function validTypingSessions(value: unknown): boolean {
  return (
    value === undefined ||
    (Array.isArray(value) &&
      value.length <= 10000 &&
      new Set(value.map((v) => v?.id)).size === value.length &&
      value.every(
        (v) =>
          v &&
          typeof v.id === "string" &&
          v.id.length > 0 &&
          v.id.length <= 300 &&
          typingSources.includes(v.source) &&
          isSubscriptionDate(v.date) &&
          (v.timestamp === undefined ||
            (typeof v.timestamp === "string" &&
              /^\d{4}-\d{2}-\d{2}T/.test(v.timestamp) &&
              Number.isFinite(Date.parse(v.timestamp)))) &&
          (v.wpm === undefined || finite(v.wpm, 1000)) &&
          (v.accuracy === undefined || finite(v.accuracy, 100)) &&
          (v.durationSeconds === undefined || finite(v.durationSeconds, 86400)),
      ))
  );
}
export function practiceDatesUpdate(habit: Habit, dates: string[], today: string): Partial<Habit> {
  const completedDates = Array.from(
    new Set(dates.filter((d) => isSubscriptionDate(d) && d <= today)),
  ).sort();
  // Preserve future legacy records without allowing new future check-ins.
  habit.completedDates
    .filter((d) => d > today)
    .forEach((d) => {
      if (!completedDates.includes(d)) completedDates.push(d);
    });
  const next = { ...habit, completedDates };
  return {
    completedDates: completedDates.sort(),
    streak:
      habit.target?.frequency === "weekly"
        ? weeklyHabitStreak(next, today)
        : pauseAwareStreak(next, today),
  };
}
export function calendarDays(month: string) {
  if (!/^\d{4}-\d{2}$/.test(month) || !isSubscriptionDate(month + "-01")) return [];
  const [year, m] = month.split("-").map(Number),
    first = new Date(Date.UTC(year, m - 1, 1)),
    offset = (first.getUTCDay() + 6) % 7;
  return Array.from({ length: 42 }, (_, i) => {
    const day = new Date(Date.UTC(year, m - 1, 1 - offset + i));
    return day.toISOString().slice(0, 10);
  });
}
export function haircutHistory(habit: Habit) {
  return Array.from(
    new Set(
      [
        ...(habit.occurrenceDates || []),
        ...(habit.counterStartDate ? [habit.counterStartDate] : []),
      ].filter(isSubscriptionDate),
    ),
  ).sort();
}
export function haircutUpdate(
  habit: Habit,
  date: string,
  today: string,
  correct = false,
): Partial<Habit> {
  if (!isSubscriptionDate(date) || date > today)
    throw new Error("Choose a valid date through today.");
  const history = haircutHistory(habit).filter((d) => !correct || d !== habit.counterStartDate);
  if (history.some((d) => d > date))
    throw new Error("The last date cannot be earlier than a previously recorded occurrence.");
  const occurrenceDates = Array.from(new Set([...history, date])).sort();
  if (occurrenceDates.length > 1000) throw new Error("History is full (1,000 dates).");
  return { trackingMode: "days-since", counterStartDate: date, occurrenceDates };
}
export function averageInterval(dates: string[]) {
  const days = Array.from(new Set(dates.filter(isSubscriptionDate))).sort();
  return days.length < 2
    ? null
    : Math.round(
        (Date.parse(days[days.length - 1] + "T12:00:00Z") - Date.parse(days[0] + "T12:00:00Z")) /
          86400000 /
          (days.length - 1),
      );
}
function csvRows(text: string): string[][] {
  const rows: string[][] = [],
    row: string[] = [];
  let cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (!quoted && cell !== "") throw new Error("Invalid CSV quoting.");
      else quoted = !quoted;
    } else if (!quoted && (c === "," || c === "\n" || c === "\r")) {
      row.push(cell);
      cell = "";
      if (c !== ",") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        rows.push([...row]);
        row.length = 0;
      }
    } else cell += c;
  }
  if (quoted) throw new Error("Unclosed CSV quote.");
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}
function importRows(text: string): Record<string, unknown>[] {
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    const raw = JSON.parse(trimmed);
    const rows = Array.isArray(raw) ? raw : raw.sessions;
    if (!Array.isArray(rows))
      throw new Error("JSON must be an array or an object with a sessions array.");
    return rows;
  }
  const rows = csvRows(trimmed);
  if (rows.length < 2) throw new Error("CSV needs a header and at least one row.");
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  if (new Set(headers).size !== headers.length) throw new Error("CSV has duplicate headers.");
  return rows.slice(1).map((row) => Object.fromEntries(headers.map((h, i) => [h, row[i] ?? ""])));
}
function metric(value: unknown, max: number): number | undefined {
  if (value === undefined || value === null || (typeof value === "string" && !value.trim()))
    return undefined;
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  if (!finite(n, max)) throw new Error("Invalid metric");
  return Math.round(n * 1000) / 1000;
}
export function parseTypingImport(
  text: string,
  source: TypingSource,
  today: string,
  timeZone: string,
) {
  if (text.length > 10_000_000) throw new Error("Use a file smaller than 10 MB.");
  const rows = importRows(text);
  if (rows.length > 10000) throw new Error("Import at most 10,000 rows at a time.");
  const sessions: TypingSession[] = [];
  let rejected = 0,
    duplicates = 0;
  const seen = new Set<string>();
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  for (const raw of rows) {
    try {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Invalid row");
      const row = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.toLowerCase(), v]));
      const dateValue = row.date,
        stamp = row.timestamp;
      let date: string, timestamp: string | undefined;
      const explicitDate = typeof dateValue === "string" && isSubscriptionDate(dateValue);
      if (stamp !== undefined && stamp !== null && stamp !== "") {
        // Only ISO timestamps with an explicit offset, or epoch milliseconds, are accepted.
        const n =
          typeof stamp === "number"
            ? stamp
            : typeof stamp === "string" && /^\d{12,14}$/.test(stamp)
              ? Number(stamp)
              : undefined;
        if (
          n === undefined &&
          (typeof stamp !== "string" ||
            !/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/.test(stamp) ||
            !isSubscriptionDate(stamp.slice(0, 10)))
        )
          throw new Error("Invalid timestamp");
        const d = new Date(n === undefined ? (stamp as string) : n);
        timestamp = d.toISOString();
        const p = formatter.formatToParts(d);
        date = explicitDate
          ? (dateValue as string)
          : ["year", "month", "day"].map((k) => p.find((v) => v.type === k)!.value).join("-");
      } else if (explicitDate) {
        date = dateValue as string;
      } else throw new Error("Missing date");
      if (!isSubscriptionDate(date) || date > today) throw new Error("Future or invalid date");
      let wpm = metric(row.wpm, 1000),
        durationSeconds = metric(
          row.durationseconds ?? row.testduration ?? row["test duration"],
          86400,
        );
      if (source === "keybr") {
        if (wpm === undefined && row.speed !== undefined) {
          const cpm = metric(row.speed, 5000);
          wpm = cpm === undefined ? undefined : Math.round((cpm / 5) * 1000) / 1000;
        }
        if (durationSeconds === undefined && row.time !== undefined) {
          const ms = metric(row.time, 86400000);
          durationSeconds = ms === undefined ? undefined : Math.round(ms) / 1000;
        }
      }
      const accuracy = metric(row.accuracy ?? row.acc, 100);
      const id = [source, timestamp || date, wpm ?? "", accuracy ?? "", durationSeconds ?? ""].join(
        "|",
      );
      if (seen.has(id)) {
        duplicates++;
        continue;
      }
      seen.add(id);
      sessions.push({
        id,
        source,
        date,
        ...(timestamp ? { timestamp } : {}),
        ...(wpm !== undefined ? { wpm } : {}),
        ...(accuracy !== undefined ? { accuracy } : {}),
        ...(durationSeconds !== undefined ? { durationSeconds } : {}),
      });
    } catch {
      rejected++;
    }
  }
  return { sessions, rejected, duplicates, total: rows.length };
}
export function typingImportPreview(habit: Habit, parsed: ReturnType<typeof parseTypingImport>) {
  const ids = new Set((habit.typingSessions || []).map((s) => s.id));
  const added = parsed.sessions.filter((s) => !ids.has(s.id));
  const newDates = Array.from(new Set(added.map((s) => s.date)))
    .filter((d) => !habit.completedDates.includes(d))
    .sort();
  return {
    ...parsed,
    added,
    newDates,
    existing: parsed.sessions.length - added.length,
    capacity: (habit.typingSessions?.length || 0) + added.length <= 10000,
  };
}
export function sourceProgress(sessions: TypingSession[]) {
  const mean = (rows: TypingSession[], key: "wpm" | "accuracy") => {
    const values = rows.flatMap((r) => (r[key] === undefined ? [] : [r[key]!]));
    return values.length
      ? { value: values.reduce((a, b) => a + b, 0) / values.length, count: values.length }
      : null;
  };
  return typingSources.flatMap((source) => {
    const rows = sessions.filter((s) => s.source === source);
    return rows.length
      ? [
          {
            source,
            count: rows.length,
            days: new Set(rows.map((s) => s.date)).size,
            wpm: mean(rows, "wpm"),
            accuracy: mean(rows, "accuracy"),
            seconds: rows
              .filter((s) => s.durationSeconds !== undefined)
              .reduce((a, b) => a + b.durationSeconds!, 0),
            timed: rows.filter((s) => s.durationSeconds !== undefined).length,
          },
        ]
      : [];
  });
}
