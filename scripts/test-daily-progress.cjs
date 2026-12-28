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
const { monthlyAudit } = load("lib/monthlyAudit.ts"),
  cat = { id: "typing" },
  now = new Date("2026-12-08T12:00:00");
const events = [
  {
    id: "overnight",
    start: new Date("2026-11-30T23:30:00"),
    end: new Date("2026-12-01T00:30:00"),
    category: cat,
  },
  {
    id: "future",
    start: new Date("2027-01-01T10:00:00"),
    end: new Date("2027-01-01T11:00:00"),
    category: cat,
  },
  {
    id: "ongoing",
    start: new Date("2026-12-08T11:30:00"),
    end: new Date("2026-12-08T13:30:00"),
    category: cat,
  },
];
const months = monthlyAudit(events, now);
assert.equal(months.get("2026-11").get("typing").minutes, 30);
assert.equal(months.get("2026-12").get("typing").minutes, 60);
assert(!months.has("2027-01"));
const { weeklyTypingProgress } = load("lib/typingStats.ts");
const s = (source, date, wpm, durationSeconds) => ({ source, date, wpm, durationSeconds });
let week = weeklyTypingProgress(
  [
    s("edclub", "2026-12-07", 40, 120),
    s("edclub", "2026-12-08", 60, 60),
    s("edclub", "2026-11-30", 30, 60),
    s("edclub", "2026-12-01", 50, 60),
    s("edclub", "2026-12-02", 900, 900),
    s("keybr", "2026-12-08", 900, 900),
  ],
  "2026-12-08",
  "edclub",
);
assert.equal(week.current.days, 2);
assert.equal(week.current.seconds, 180);
assert.equal(week.change, 10);
assert.equal(week.previous.wpm, 40);
assert.equal(weeklyTypingProgress([], "2026-12-08", "edclub").change, null);
const { dailySavedCandidate } = load("lib/savedResurfacing.ts");
const base = { available: true, url: "https://example.test", readLater: true };
const links = [
  { ...base, id: "old", savedAt: Date.parse("2026-11-01") },
  { ...base, id: "new", savedAt: Date.parse("2026-12-07") },
  { ...base, id: "snoozed", savedAt: Date.parse("2026-01-01"), readingReminderDate: "2026-12-09" },
  { ...base, id: "read", savedAt: Date.parse("2025-01-01"), readingStatus: "read" },
];
assert.equal(dailySavedCandidate(links, "2026-12-08").id, "old");
assert.equal(dailySavedCandidate(links, "2026-12-08", ["old"]), undefined);
assert.equal(
  dailySavedCandidate(
    [{ ...base, id: "bad", url: "javascript:alert(1)", savedAt: 1 }],
    "2026-12-08",
  ),
  undefined,
);
const { accountStorageKey } = load("lib/accountStorage.ts");
assert.notEqual(
  accountStorageKey("routino_daily_saved_pick", "a@example.test"),
  accountStorageKey("routino_daily_saved_pick", "b@example.test"),
);
console.log(
  "Passed: split-month elapsed activity, future exclusion, matched weekdays and source-specific WPM, missing metrics, old-link reminders/review exclusions, safe URLs and account-scoped daily picks.",
);
