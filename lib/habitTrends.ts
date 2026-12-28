import { habitScheduleOn } from "@/lib/habitScheduleHistory";
import type { Habit } from "@/types/dashboard";
import { habitActive } from "@/lib/habitTargets";
import { csvTextCell } from "@/lib/csv";
export function habitTrendRows(habits: Habit[], days: 30 | 90, today: string) {
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(`${today}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() - (days - 1 - index));
    const day = date.toISOString().slice(0, 10);
    return habits
      .filter((h) => h.trackingMode !== "days-since")
      .map((h) => {
        const schedule = habitScheduleOn(h, day);
        return {
          id: h.id,
          name: h.name,
          day,
          known: schedule.known,
          active: habitActive(schedule.habit, day),
          completed: h.completedDates.includes(day),
          weekly: schedule.habit.target?.frequency === "weekly",
        };
      });
  }).flat();
}
export function habitTrendsCsv(rows: ReturnType<typeof habitTrendRows>) {
  return (
    "\uFEFF" +
    [
      [
        "Habit ID",
        "Habit",
        "Date",
        "Scheduled and unpaused",
        "Recorded check-in",
        "Target type",
        "Schedule basis",
      ]
        .map(csvTextCell)
        .join(","),
      ...rows.map((r) =>
        [
          r.id,
          r.name,
          r.day,
          String(r.active),
          String(r.completed),
          r.weekly ? "weekly" : "scheduled days",
          r.known ? "recorded schedule" : "current settings; historical schedule unknown",
        ]
          .map(csvTextCell)
          .join(","),
      ),
    ].join("\r\n")
  );
}
