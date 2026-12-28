"use client";
import { calendarRangeCoverage, type CalendarCoverageInfo } from "@/lib/calendarCoverage";
export function CalendarRangeHint({
  sources = [],
  expected = [],
  from,
  to = from,
}: {
  sources?: CalendarCoverageInfo[];
  expected?: string[];
  from: Date;
  to?: Date;
}) {
  const result = calendarRangeCoverage(sources, expected, from, to);
  const format = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  return (
    <div
      role="status"
      aria-label="Visible calendar coverage"
      className={`mb-4 rounded-xl border px-3 py-2 text-xs ${result.state === "loaded" ? "border-emerald-100 bg-emerald-50/50 text-emerald-900" : "border-amber-100 bg-amber-50/50 text-amber-900"}`}
    >
      <p className="font-semibold">
        {result.state === "loaded"
          ? "Loaded calendar range"
          : result.state === "partial"
            ? "Partial calendar coverage"
            : "Calendar coverage not loaded"}{" "}
        · {format(from)}
        {format(from) !== format(to) ? ` – ${format(to)}` : ""}
      </p>
      <p className="mt-1 leading-relaxed">
        {result.state === "loaded"
          ? "Reported connected sources cover this range. Empty results mean no matching loaded events; booking still rechecks calendars."
          : "Empty dates are not verified availability. Open Calendar coverage below for provider ranges and check the original calendar before planning."}
      </p>
      {result.states.length > 0 && (
        <p className="mt-1 text-[10px]">
          {result.states
            .map(
              (row) =>
                `${row.source}: ${row.state === "loaded" ? "range fetched" : row.state === "partial" ? "partial / incomplete" : "not loaded"}`,
            )
            .join(" · ")}
        </p>
      )}
    </div>
  );
}
