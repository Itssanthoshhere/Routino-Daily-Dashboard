const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  ts = require("typescript");
const cache = {};
function load(file) {
  if (cache[file]) return cache[file].exports;
  const m = { exports: {} };
  cache[file] = m;
  new Function(
    "require",
    "module",
    "exports",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
  )((name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)), m, m.exports);
  return m.exports;
}
const { auditPeriodBounds, summarizeAuditPeriod } = load("lib/auditPeriods.ts");
assert.throws(() => auditPeriodBounds({ from: "2026-02-30", to: "2026-03-01" }));
assert.throws(() => auditPeriodBounds({ from: "2026-12-02", to: "2026-12-01" }));
assert.equal(auditPeriodBounds({ from: "2026-03-07", to: "2026-03-09" }).days, 3);
const event = (start, end) => ({
    category: { id: "typing" },
    start: new Date(start),
    end: new Date(end),
  }),
  period = { from: "2026-12-01", to: "2026-12-01" };
let report = summarizeAuditPeriod(
  [
    event("2026-11-30T23:30:00", "2026-12-01T00:30:00"),
    event("2026-12-01T11:00:00", "2026-12-01T13:00:00"),
    event("2026-12-02T10:00:00", "2026-12-02T11:00:00"),
  ],
  period,
  new Date("2026-12-01T12:00:00"),
);
assert.equal(report.total, 90);
assert.equal(report.rows.get("typing").count, 2);
const { typingMilestones } = load("lib/typingMilestones.ts");
const dates = Array.from({ length: 100 }, (_, i) =>
  new Date(Date.UTC(2026, 6, 1 + i)).toISOString().slice(0, 10),
);
const habit = {
  completedDates: [...dates, dates[0], "invalid", "2027-01-01"],
  typingSessions: [
    { id: "one", source: "edclub", date: "2026-12-01", wpm: 45 },
    { id: "two", source: "edclub", date: "2027-01-01", wpm: 999 },
    { id: "three", source: "monkeytype", date: "2026-12-01", wpm: 120 },
  ],
  typingSourceSummaries: [{ source: "edclub", wpm: 500 }],
};
const original = JSON.stringify(habit),
  milestones = typingMilestones(habit, "2026-12-08", "edclub");
assert.equal(milestones.days, 100);
assert.equal(milestones.earned.at(-1).date, dates[99]);
assert.equal(milestones.best.wpm, 45);
assert.equal(milestones.remaining, 150);
assert.equal(typingMilestones(habit, "2026-12-08", "keybr").best, null);
assert.equal(JSON.stringify(habit), original);
const { calendarRangeCoverage } = load("lib/calendarCoverage.ts");
const source = (start, end, complete = true) => ({
    source: "Google Calendar",
    start,
    end,
    complete,
    checkedAt: "2026-12-08T12:00:00Z",
  }),
  date = new Date("2026-12-08T12:00:00");
const first = new Date("2026-12-08T00:00:00").toISOString(),
  middle = new Date("2026-12-08T12:00:00").toISOString(),
  last = new Date("2026-12-09T00:00:00").toISOString();
assert.equal(
  calendarRangeCoverage([source(first, middle), source(middle, last)], ["Google Calendar"], date)
    .state,
  "loaded",
);
assert.equal(
  calendarRangeCoverage([source(first, last, false)], ["Google Calendar"], date).state,
  "partial",
);
assert.equal(
  calendarRangeCoverage([source(first, last)], ["Google Calendar", "Outlook Calendar"], date).state,
  "partial",
);
assert.equal(calendarRangeCoverage([], ["Google Calendar"], date).state, "unknown");
assert.equal(
  calendarRangeCoverage([source(first, last)], ["Google Calendar"], date, new Date("2026-12-01"))
    .state,
  "unknown",
);
assert.equal(
  calendarRangeCoverage(
    [{ ...source(first, last), checkedAt: "invalid" }],
    ["Google Calendar"],
    date,
  ).state,
  "partial",
);
console.log(
  "Passed: inclusive custom ranges, DST calendar-day lengths, overlap clipping, future-time exclusion, unique dated milestones/source bests, immutable records, merged provider coverage, missing sources and invalid metadata.",
);
