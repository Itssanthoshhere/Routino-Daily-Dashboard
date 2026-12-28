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
const { bulkReminderSnooze } = load("lib/bulkReminderSnooze.ts");
const now = Date.parse("2026-12-03T06:30:00Z"),
  until = "2026-12-04T03:30:00.000Z",
  entries = [{ key: "other", until: "2026-12-10T03:30:00.000Z" }],
  item = { id: "a", date: "2026-12-03", occurrence: "occurrence" };
const snoozed = bulkReminderSnooze([item, item], entries, until, now);
assert.equal(snoozed.length, 2);
assert.deepEqual(entries, [{ key: "other", until: "2026-12-10T03:30:00.000Z" }]);
assert.throws(() => bulkReminderSnooze([item], entries, "2026-12-01T00:00:00Z", now));
assert.equal(entries.length, 1);
const { focusInsightGroups } = load("lib/focusInsights.ts");
const { focusHistory } = load("lib/focusHistory.ts");
const session = {
    id: "s",
    kind: "session",
    taskId: "t",
    taskTitle: "Old title",
    minutes: 25,
    completedAt: "2026-12-02T09:00:00Z",
  },
  sessions = focusHistory([
    session,
    session,
    { ...session, id: "other", taskId: undefined, taskTitle: "Other intention" },
  ]);
const tasks = [{ id: "t", projectName: "Demo" }];
assert.equal(focusInsightGroups(sessions, tasks, "project").length, 2);
assert.equal(focusInsightGroups(sessions, tasks, "month")[0].minutes, 50);
assert.equal(focusInsightGroups(sessions, tasks, "task")[0].sessions, 1);
assert.equal(
  focusInsightGroups(
    [
      { ...session, taskId: undefined },
      { ...session, taskId: undefined, taskTitle: "Different" },
    ],
    tasks,
    "task",
  ).length,
  2,
);
const { validHabit } = load("lib/workspaceValidation.ts");
const habit = { id: "h", name: "Read", streak: 2, completedDates: ["2026-12-02"], archived: true };
assert(validHabit(habit));
assert(!validHabit({ ...habit, archived: "yes" }));
const { weeklyReview } = load("lib/weeklyReview.ts");
assert.equal(weeklyReview([], [], [habit], [], new Date(now)).habitProgress.length, 0);
const { monthlyReview } = load("lib/monthlyReview.ts");
assert.equal(monthlyReview([], [], [habit], {}, "2026-12", new Date(now)).checkins, 1);
const { upcomingProjectTargets } = load("lib/upcomingProjectTargets.ts");
const projectTasks = [
  { id: "p", title: "Demo", projectName: "Demo", milestone: "Draft", checked: false },
  { id: "done", projectName: "Finished", checked: true },
];
const targetEntries = [
  { project: "demo", milestone: "Draft", date: "2026-12-09" },
  { project: "demo", milestone: "", date: "2026-12-10" },
  { project: "orphan", milestone: "", date: "2026-12-01" },
  { project: "finished", milestone: "", date: "2026-12-02" },
];
assert.equal(
  upcomingProjectTargets(projectTasks, targetEntries, "2026-12-03", "week", false).length,
  1,
);
assert.equal(
  upcomingProjectTargets(projectTasks, targetEntries, "2026-12-03", "overdue", false)[0].found,
  false,
);
assert.equal(
  upcomingProjectTargets(projectTasks, targetEntries, "2026-12-03", "all", true).length,
  4,
);
assert.equal(
  upcomingProjectTargets(projectTasks, targetEntries, "2026-12-03", "all", false).length,
  3,
);
console.log(
  "Passed: immutable bulk snoozes, invalid-time protection, filtered focus grouping, archived history validation/counts and completed/missing/seven-day target boundaries.",
);
