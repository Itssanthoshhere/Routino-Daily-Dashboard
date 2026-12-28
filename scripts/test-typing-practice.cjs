const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript"),
  loaded = {};
function load(file) {
  if (loaded[file]) return loaded[file].exports;
  const module = { exports: {} };
  loaded[file] = module;
  new Function(
    "require",
    "module",
    "exports",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  )(
    (name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
    module,
    module.exports,
  );
  return module.exports;
}
const {
  calendarDays,
  parseTypingImport,
  typingImportPreview,
  sourceProgress,
  practiceDatesUpdate,
  haircutHistory,
  haircutUpdate,
  averageInterval,
  validTypingSessions,
} = load("lib/typingPractice.ts");
const { validHabit } = load("lib/workspaceValidation.ts");
const today = "2026-12-07";
const habit = { id: "fictional", name: "Typing", streak: 0, completedDates: ["2026-11-01"] };
const keybr = JSON.stringify([
  { timeStamp: "2026-11-30T20:00:00Z", speed: 300, time: 60000 },
  { timeStamp: "2026-11-30T20:00:00Z", speed: 300, time: 60000 },
  { timeStamp: "2026-12-08T00:00:00Z", speed: 300, time: 60000 },
  { date: "2026-02-30" },
  null,
]);
const parsed = parseTypingImport(keybr, "keybr", today, "Asia/Kolkata");
assert.equal(parsed.sessions.length, 1);
assert.equal(parsed.sessions[0].date, "2026-12-01");
assert.equal(parsed.sessions[0].wpm, 60);
assert.equal(parsed.sessions[0].durationSeconds, 60);
assert.equal(parsed.sessions[0].accuracy, undefined);
assert.equal(parsed.duplicates, 1);
assert.equal(parsed.rejected, 3);
assert(validTypingSessions(parsed.sessions));
assert.equal(parseTypingImport(keybr, "keybr", today, "UTC").sessions[0].date, "2026-11-30");
const preview = typingImportPreview(habit, parsed);
assert.deepEqual(preview.newDates, ["2026-12-01"]);
assert.equal(
  typingImportPreview(
    { ...habit, typingSessions: parsed.sessions, completedDates: ["2026-12-01"] },
    parsed,
  ).existing,
  1,
);
assert.equal(
  typingImportPreview(
    {
      ...habit,
      typingSessions: Array.from({ length: 10000 }, (_, i) => ({
        ...parsed.sessions[0],
        id: "old-" + i,
      })),
    },
    parsed,
  ).capacity,
  false,
);
const csv =
  "date,wpm,accuracy,durationSeconds\r\n2026-11-01,50,98,30\r\n2026-11-02,,99,\r\n2026-11-03,-1,80,4\r\n2026-11-04,60,101,3\r\n2026-11-05,,,\r\n2026-11-06,Infinity,,\r\n";
const normalized = parseTypingImport(csv, "edclub", today, "UTC");
assert.equal(normalized.sessions.length, 3);
assert.equal(normalized.rejected, 3);
assert.equal(normalized.sessions[1].wpm, undefined);
assert.equal(normalized.sessions[2].durationSeconds, undefined);
assert.throws(() => parseTypingImport('date,wpm\n"2026-11-01,50', "manual", today, "UTC"), /quote/);
assert.throws(
  () => parseTypingImport("date,date\n2026-11-01,2026-11-01", "manual", today, "UTC"),
  /duplicate/,
);
assert.throws(() => parseTypingImport("[]".padEnd(10000001, " "), "manual", today, "UTC"), /10 MB/);
assert.equal(parseTypingImport('[{"timestamp":"12/01/2026"}]', "manual", today, "UTC").rejected, 1);
const withBoth = parseTypingImport(
  '[{"date":"2026-11-01","timestamp":"2026-11-01T10:00:00Z","wpm":50},{"date":"2026-11-01","timestamp":"2026-11-01T11:00:00Z","wpm":50}]',
  "monkeytype",
  today,
  "UTC",
);
assert.equal(withBoth.sessions.length, 2);
assert(withBoth.sessions[0].timestamp);
const progress = sourceProgress([...parsed.sessions, ...normalized.sessions]);
assert.equal(progress.length, 2);
assert.equal(progress[0].wpm.value, 60);
assert.equal(progress[2], undefined);
assert.equal(progress[1].wpm.count, 1);
assert.equal(progress[1].accuracy.count, 2);
assert.equal(progress[1].accuracy.value, 98.5);
const updated = practiceDatesUpdate(habit, ["2026-12-06", "2026-12-07", "2026-12-07"], today);
assert.deepEqual(updated.completedDates, ["2026-12-06", "2026-12-07"]);
assert.equal(updated.streak, 2);
assert.deepEqual(habit.completedDates, ["2026-11-01"]);
assert(validHabit({ ...habit, ...updated, typingSessions: parsed.sessions }));
assert(!validHabit({ ...habit, typingSessions: [{ ...parsed.sessions[0], accuracy: 101 }] }));
assert(!validTypingSessions([...parsed.sessions, ...parsed.sessions]));
const days = calendarDays("2026-12");
assert.equal(days.length, 42);
assert.equal(days[0], "2026-11-30");
assert.equal(days[41], "2027-01-10");
assert.equal(calendarDays("garbage").length, 0);
const haircut = {
  id: "hair",
  name: "Haircut",
  streak: 5,
  completedDates: ["2026-11-11", "2026-11-12", "2026-11-13"],
  trackingMode: "days-since",
  counterStartDate: "2026-11-11",
};
assert.deepEqual(haircutHistory(haircut), ["2026-11-11"]);
const record = haircutUpdate(haircut, today, today);
assert.deepEqual(record.occurrenceDates, ["2026-11-11", today]);
assert.equal(record.counterStartDate, today);
assert.equal(averageInterval(record.occurrenceDates), 26);
assert.equal(averageInterval(["2026-11-11"]), null);
assert.deepEqual(haircut.completedDates, ["2026-11-11", "2026-11-12", "2026-11-13"]);
const correction = haircutUpdate({ ...haircut, ...record }, "2026-12-05", today, true);
assert.deepEqual(correction.occurrenceDates, ["2026-11-11", "2026-12-05"]);
assert.throws(() => haircutUpdate({ ...haircut, ...record }, "2026-11-10", today, true), /earlier/);
assert.throws(() => haircutUpdate(haircut, "2026-12-08", today), /valid/);
assert(validHabit({ ...haircut, ...correction }));
assert(!validHabit({ ...haircut, occurrenceDates: ["2026-11-11", "2026-11-11"] }));
console.log(
  "Passed: timezone-aware import parsing, units, invalid and duplicate rows, preview deduplication, missing metrics, calendar dates, check-in streaks, persisted validation and explicit haircut intervals.",
);

const { dailyTypingStats, formatTypingTime, validTypingSummaries } = load("lib/typingStats.ts");
assert.deepEqual(
  dailyTypingStats([
    { id: "a", source: "keybr", date: "2026-12-05", wpm: 40, durationSeconds: 60 },
    { id: "b", source: "keybr", date: "2026-12-05", wpm: 60, accuracy: 95 },
  ]),
  [{ date: "2026-12-05", count: 2, wpm: 50, accuracy: 95, seconds: 60, timed: 1 }],
);
assert.equal(formatTypingTime(30144.65), "8h 22m");
assert.equal(formatTypingTime(30), "30s");
const snapshot = {
  id: "sample",
  source: "edclub",
  scope: "Typing",
  observedAt: "2026-12-07T06:00:00Z",
  periodLabel: "Website Daily view",
  wpm: 49,
  durationSeconds: 7200,
};
assert(validTypingSummaries([snapshot]));
assert(!validTypingSummaries([{ ...snapshot, accuracy: 101 }]));
assert(!validTypingSummaries([snapshot, snapshot]));
assert(validHabit({ ...habit, typingSourceSummaries: [snapshot] }));
assert(!validHabit({ ...habit, typingSourceSummaries: [{ ...snapshot, observedAt: "garbage" }] }));
console.log(
  "Passed: daily metric coverage, readable durations and separately validated website snapshots.",
);
