export type CalendarCoverageInfo = {
  source: string;
  start: string;
  end: string;
  checkedAt: string;
  complete: boolean;
};
export function calendarRangeCoverage(
  sources: CalendarCoverageInfo[],
  expected: string[],
  from: Date,
  to = from,
) {
  const start = new Date(from);
  start.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  end.setDate(end.getDate() + 1);
  const names = Array.from(
    new Set(expected.length ? expected : sources.map((source) => source.source)),
  );
  const valid = Number.isFinite(start.getTime()) && Number.isFinite(end.getTime()) && end > start;
  const states = names.map((name) => {
    if (!valid) return { source: name, state: "unknown" as const };
    const all = sources
      .filter((source) => source.source === name)
      .map((source) => ({
        ...source,
        first: Date.parse(source.start),
        last: Date.parse(source.end),
      }))
      .filter(
        (source) =>
          Number.isFinite(source.first) &&
          Number.isFinite(source.last) &&
          source.last > source.first,
      );
    let through = start.getTime();
    for (const interval of all
      .filter((source) => source.complete && Number.isFinite(Date.parse(source.checkedAt)))
      .sort((a, b) => a.first - b.first)) {
      if (interval.first > through) break;
      if (interval.last > through) through = interval.last;
    }
    return {
      source: name,
      state:
        through >= end.getTime()
          ? ("loaded" as const)
          : all.some((row) => row.first < end.getTime() && row.last > start.getTime())
            ? ("partial" as const)
            : ("unknown" as const),
    };
  });
  return {
    states,
    state:
      states.length && states.every((row) => row.state === "loaded")
        ? ("loaded" as const)
        : states.some((row) => row.state !== "unknown")
          ? ("partial" as const)
          : ("unknown" as const),
  };
}
