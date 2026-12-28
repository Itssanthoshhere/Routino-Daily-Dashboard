const assert = require("node:assert/strict"),
  fs = require("node:fs"),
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
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
  )((name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)), m, m.exports);
  return m.exports;
}
const { calendarMonthDays } = load("lib/calendarMonth.ts");
assert.equal(calendarMonthDays("2026-02").length, 35);
assert.equal(calendarMonthDays("2026-02")[0], "2026-01-26");
assert.equal(calendarMonthDays("2024-02").filter((d) => d.startsWith("2024-02")).length, 29);
assert.equal(calendarMonthDays("2026-13").length, 0);
const { eventOverlapsLocalDay } = load("lib/meeting.ts");
assert(
  eventOverlapsLocalDay(
    {
      start: { dateTime: new Date(2026, 11, 2, 23, 30).toISOString() },
      end: { dateTime: new Date(2026, 11, 3, 2).toISOString() },
    },
    "2026-12-03",
  ),
);
assert(
  !eventOverlapsLocalDay(
    { start: { date: "2026-12-02" }, end: { date: "2026-12-03" } },
    "2026-12-03",
  ),
);
const { validProjectTargets } = load("lib/projectTargets.ts");
const target = { project: "demo", milestone: "", date: "2026-12-20" };
assert(validProjectTargets({ id: "project-targets", entries: [target] }));
assert(!validProjectTargets({ id: "project-targets", entries: [target, target] }));
assert(
  !validProjectTargets({ id: "project-targets", entries: [{ ...target, date: "2026-02-30" }] }),
);
assert(!validProjectTargets({ id: "project-targets", entries: [{ ...target, project: "Demo" }] }));
const { validWorkspacePreference } = load("lib/workspacePreferences.ts");
assert(validWorkspacePreference({ id: "project-targets", entries: [target] }));
const { changeSavedCollection } = load("lib/savedCollections.ts");
const links = [
  { id: "a", readingStatus: "read", readingReminderDate: "2026-12-03", readingTags: ["tag"] },
  { id: "b" },
];
const moved = changeSavedCollection(links, ["a"], " Learning ");
assert.equal(moved[0].readingCollection, "Learning");
assert.equal(moved[0].readingStatus, "read");
assert.deepEqual(moved[0].readingTags, ["tag"]);
assert.strictEqual(moved[1], links[1]);
assert.equal(links[0].readingCollection, undefined);
assert.equal(changeSavedCollection(moved, ["a"], "")[0].readingCollection, undefined);
assert.throws(() => changeSavedCollection(links, ["a"], "x".repeat(61)));
const { monthlyReview } = load("lib/monthlyReview.ts");
const now = new Date("2026-12-03T12:00:00+05:30"),
  at = Date.parse("2026-12-02T08:00:00Z");
const task = { id: "t", checked: true, activity: [{ action: "Completed", at }] },
  session = {
    id: "s",
    kind: "session",
    minutes: 25,
    taskTitle: "Demo",
    completedAt: "2026-12-02T08:00:00Z",
  },
  habit = { id: "h", completedDates: ["2026-12-02", "2026-12-02", "2026-12-09"] };
const journal = {
  year: 2026,
  title: "Demo",
  expenses: [
    { month: 12, amount: 10, income: 20 },
    { month: 11, amount: 50 },
  ],
};
const result = monthlyReview(
  [task, { ...task, id: "reopened", checked: false }],
  [session, session],
  [habit],
  { a: journal, b: journal },
  "2026-12",
  now,
);
assert.equal(result.completed, 1);
assert.equal(result.minutes, 25);
assert.equal(result.checkins, 1);
assert.equal(result.spending.length, 2);
assert.equal(result.spending[0].amount, 10);
assert.equal(monthlyReview([], [], [], {}, "2027-01", now), null);
const { searchWorkspace } = load("lib/workspaceSearch.ts");
const documents = [
  {
    id: "doc",
    owner: "Music",
    context: "Receipt",
    kind: "subscription",
    document: { name: "Demo invoice.pdf", uploadedAt: "2026-12-01T08:00:00Z" },
  },
];
const search = searchWorkspace("demo invoice", [], [], [], undefined, [], {}, documents);
assert.equal(search.length, 1);
assert.equal(search[0].kind, "document");
assert(!JSON.stringify(search).includes("pathname"));
console.log(
  "Passed: month grid, overnight and exclusive ends, validated target preferences, preserving collection moves, monthly history deduplication and metadata-only document search.",
);
