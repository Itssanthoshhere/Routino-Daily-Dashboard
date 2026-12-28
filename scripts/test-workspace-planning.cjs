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
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  )((name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)), m, m.exports);
  return m.exports;
}
const { todayQueue, weeklyPlanning, planningSelectionUnchanged, undoReminderSnoozes } = load(
    "lib/workspacePlanning.ts",
  ),
  { resolveSearchDates, emptySearchFilters } = load("lib/searchFilters.ts"),
  { validWorkspacePreference } = load("lib/workspacePreferences.ts"),
  { validSavedSearchPreference } = load("lib/savedSearches.ts");
const task = {
  id: "task",
  title: "Demo task",
  meta: "Original",
  checked: false,
  priority: false,
  createdAt: 1,
  dueDate: "2026-12-03",
  opportunityProgress: { stage: "Applied", followUpDate: "2026-12-03" },
};
const rows = [
  {
    id: "task:task",
    taskId: "task",
    title: "Demo task",
    date: "2026-12-03",
    kind: "task",
    target: "tasks",
    detail: "Original",
  },
  {
    id: "saved:one",
    title: "Demo link",
    date: "2026-12-02",
    kind: "saved",
    target: "saved",
    detail: "",
  },
  {
    id: "future",
    title: "Later",
    date: "2026-12-04",
    kind: "renewal",
    target: "subscriptions",
    detail: "",
  },
];
const original = JSON.stringify({ task, rows });
const queue = todayQueue(rows, [task], "2026-12-03");
assert.equal(queue.length, 2);
assert(queue[1].detail.includes("Application follow-up"));
assert.equal(JSON.stringify({ task, rows }), original);
assert.equal(todayQueue([], [{ ...task, checked: true }], "2026-12-03").length, 0);
assert.equal(
  todayQueue(
    [],
    [{ ...task, opportunityProgress: { stage: "Closed", followUpDate: "2026-12-03" } }],
    "2026-12-03",
  ).length,
  0,
);
const tasks = [
  task,
  { ...task, id: "future", dueDate: "2026-12-08" },
  { ...task, id: "done", checked: true },
];
const plan = weeklyPlanning(tasks, new Date("2026-12-03T12:00:00"));
assert.equal(plan.from, "2026-12-07");
assert.equal(plan.through, "2026-12-13");
assert.equal(plan.carry.length, 1);
assert.equal(plan.upcoming.length, 1);
assert.equal(weeklyPlanning(tasks, new Date("2026-12-07T12:00:00")).from, "2026-12-14");
assert(planningSelectionUnchanged(tasks, [task], ["task"]));
assert(!planningSelectionUnchanged([{ ...task, title: "Changed" }], [task], ["task"]));
assert(!planningSelectionUnchanged(tasks, [task], []));
const before = [{ key: "a", until: "2026-12-03T12:00:00.000Z" }],
  after = [{ key: "a", until: "2026-12-04T12:00:00.000Z" }],
  other = { key: "other", until: "2026-12-05T12:00:00.000Z" },
  display = { id: "display", textSize: "large", contrast: "strong", reduceMotion: true };
const records = [display, { id: "reminder-snoozes", entries: [...after, other] }];
const undone = undoReminderSnoozes(records, before, after);
assert.deepEqual(undone[0], display);
assert.deepEqual(undone[1].entries, [...before, other]);
assert.equal(
  undoReminderSnoozes(
    [
      display,
      { id: "reminder-snoozes", entries: [{ ...after[0], until: "2026-12-06T12:00:00.000Z" }] },
    ],
    before,
    after,
  ),
  null,
);
const f = { ...emptySearchFilters, kind: "task", status: "open", datePreset: "overdue" };
assert.equal(resolveSearchDates(f, new Date("2026-03-01T12:00:00")).to, "2026-02-28");
assert.deepEqual(
  [
    resolveSearchDates({ ...f, datePreset: "next-week" }, new Date("2026-12-07T12:00:00")).from,
    resolveSearchDates({ ...f, datePreset: "next-week" }, new Date("2026-12-07T12:00:00")).to,
  ],
  ["2026-12-14", "2026-12-20"],
);
assert(
  validSavedSearchPreference({
    id: "saved-searches",
    entries: [{ id: "demo", name: "Overdue tasks", query: "", filters: f }],
  }),
);
assert(
  validWorkspacePreference({ id: "overview", order: ["tasks"], hidden: [], collapsed: ["tasks"] }),
);
assert(validWorkspacePreference({ id: "overview", order: ["tasks"], hidden: [] }));
assert(
  !validWorkspacePreference({
    id: "overview",
    order: ["tasks"],
    hidden: [],
    collapsed: ["unknown"],
  }),
);
console.log(
  "Passed: immutable deduplicated Today queue, active follow-ups, next-calendar-week boundaries, stale planning guards, scoped snooze Undo preserving unrelated entries, relative saved views and backward-compatible collapsed widget validation.",
);
