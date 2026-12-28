import { localDay } from "@/lib/taskDates";
export function calendarMonthDays(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
  const first = new Date(`${month}-01T12:00:00`),
    start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  const next = new Date(first);
  next.setMonth(next.getMonth() + 1);
  next.setDate(0);
  const length = Math.ceil((((first.getDay() + 6) % 7) + next.getDate()) / 7) * 7;
  return Array.from({ length }, (_, i) => {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    return localDay(date);
  });
}
