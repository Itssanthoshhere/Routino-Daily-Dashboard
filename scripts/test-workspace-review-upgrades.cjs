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
  )((n) => (n.startsWith("@/") ? load(n.slice(2) + ".ts") : require(n)), m, m.exports);
  return m.exports;
}
const { pendingChanges } = load("lib/pendingChanges.ts");
const before = {
  tasks: [
    { id: "edit", title: "Before" },
    { id: "delete", title: "Remove" },
  ],
  notes: [],
};
const patch = {
  tasks: [
    { id: "edit", title: "After" },
    { id: "add", title: "New" },
  ],
  replaceTaskIds: ["edit", "add"],
  deletedTaskIds: ["delete"],
  notes: [{ id: "locked", title: "Secret title", content: "private", isEncrypted: true }],
  collectionChanges: { notes: { replaceIds: ["locked"], deletedIds: [] } },
};
const original = JSON.stringify([patch, before]);
const rows = pendingChanges(patch, before);
assert.deepEqual(
  rows.map((r) => r.action),
  ["Edit", "Add", "Delete", "Add"],
);
assert.equal(rows[3].label, "Protected note");
assert(!JSON.stringify(rows).includes("Secret title"));
assert.equal(JSON.stringify([patch, before]), original);
assert.equal(pendingChanges({ habits: [{ id: "h", name: "Demo" }] }, {})[0].action, "Save");
const { compareNoteText } = load("lib/noteComparison.ts");
const diff = compareNoteText(
  { title: "New", text: "same\nnew\nend", checklist: [{ id: "x", text: "Step", done: true }] },
  { title: "Old", text: "same\nold\nend", checklist: [{ id: "x", text: "Step", done: false }] },
);
assert.deepEqual(diff.currentLines, ["new"]);
assert.deepEqual(diff.selectedLines, ["old"]);
assert.equal(diff.checklist.length, 1);
assert(diff.titleChanged);
assert(compareNoteText({ text: "same" }, { text: "same" }).unchanged);
const { renameProject, saveProjectRenameDraft } = load("lib/projectRename.ts");
const tasks = [
  {
    id: "a",
    title: "Demo",
    projectName: "Alpha",
    milestone: "One",
    dueDate: "2026-12-10",
    recurrenceTemplate: { title: "Again", projectName: "Alpha" },
  },
  { id: "b", projectName: "Beta" },
];
const targets = {
  id: "project-targets",
  entries: [{ project: "alpha", milestone: "One", date: "2026-12-12" }],
};
const source = JSON.stringify([tasks, targets]);
const renamed = renameProject(tasks, targets, "alpha", "Gamma");
assert.equal(renamed.tasks[0].projectName, "Gamma");
assert.equal(renamed.tasks[0].recurrenceTemplate.projectName, "Gamma");
assert.equal(renamed.tasks[0].milestone, "One");
assert.equal(renamed.tasks[0].dueDate, "2026-12-10");
assert.strictEqual(renamed.tasks[1], tasks[1]);
assert.equal(renamed.targets.entries[0].project, "gamma");
assert.equal(JSON.stringify([tasks, targets]), source);
assert.throws(() => renameProject(tasks, targets, "alpha", "Beta"));
assert.throws(() => renameProject(tasks, targets, "missing", "Gamma"));
const { withHabitScheduleHistory, habitScheduleOn } = load("lib/habitScheduleHistory.ts");
const { validHabitPlanning } = load("lib/habitTargets.ts");
const habit = {
  id: "h",
  name: "Walk",
  streak: 1,
  completedDates: ["2026-12-01"],
  target: { frequency: "daily", count: 1 },
};
const next = withHabitScheduleHistory(
  habit,
  { target: { frequency: "weekly", count: 3 } },
  "2026-12-05",
  100,
);
assert.equal(next.scheduleHistory.length, 1);
assert.equal(habitScheduleOn(next, "2026-12-04").known, false);
assert.equal(habitScheduleOn(next, "2026-12-05").habit.target.frequency, "weekly");
assert(validHabitPlanning(next));
assert(!validHabitPlanning({ ...next, scheduleHistory: [{ from: "bad", recordedAt: 1 }] }));
const twice = withHabitScheduleHistory(
  next,
  { target: { frequency: "weekly", count: 4 } },
  "2026-12-05",
  200,
);
assert.equal(twice.scheduleHistory.length, 1);
assert.deepEqual(twice.completedDates, habit.completedDates);
assert.equal(
  withHabitScheduleHistory(next, { name: "New" }, "2026-12-06").scheduleHistory.length,
  1,
);
const { expenseDuplicateGroups } = load("lib/expenseDuplicates.ts");
const expense = {
  id: "a",
  dateStr: "2026-12-01",
  item: "Groceries",
  amount: 120,
  category: "Food",
};
const journals = {
  one: {
    title: "One",
    expenses: [
      expense,
      { ...expense, id: "b" },
      { ...expense, id: "income", amount: 0, income: 120 },
    ],
  },
  two: {
    title: "Two",
    expenses: [
      { ...expense, id: "c", item: " groceries " },
      { ...expense, id: "other", amount: 121 },
    ],
  },
};
const journalBefore = JSON.stringify(journals);
const duplicates = expenseDuplicateGroups(journals);
assert.equal(duplicates.groups.length, 1);
assert.equal(duplicates.groups[0].rows.length, 3);
assert.equal(JSON.stringify(journals), journalBefore);
console.log(
  "Passed: private-safe queue previews, bounded note comparisons, guarded project rename, prospective habit schedule history and read-only duplicate expenses.",
);

const stored = { routino_tasks: JSON.stringify(tasks) };
assert.throws(
  () =>
    saveProjectRenameDraft(
      (key, value) => {
        if (key === "routino_workspace_preferences") throw Error("quota");
        stored[key] = value;
      },
      renamed.tasks,
      [],
      tasks,
    ),
  /quota/,
);
assert.equal(stored.routino_tasks, JSON.stringify(tasks));
