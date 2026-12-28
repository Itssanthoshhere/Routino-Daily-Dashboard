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
const { normalizeTaskTags, tags, taskTags, inTaskInbox, bulkUpdateTasks, taskProjectGroups } =
  load("lib/taskOrganization.ts");
const { validTask } = load("lib/workspaceValidation.ts");
const base = {
  id: "a",
  title: "A",
  meta: "Custom context #finance",
  checked: false,
  priority: false,
  createdAt: 1,
  category: "work",
};
assert.deepEqual(normalizeTaskTags("#Finance, college family Finance"), [
  "finance",
  "college",
  "family",
]);
assert.deepEqual(normalizeTaskTags("தமிழ், Family"), ["தமிழ்", "family"]);
assert.deepEqual(taskTags(base), ["finance"]);
assert.deepEqual(taskTags({ ...base, tags: [] }), []);
assert.equal(inTaskInbox(base), false);
assert.equal(inTaskInbox({ ...base, inbox: true }), true);
assert.equal(inTaskInbox({ ...base, inbox: true, dueDate: "2026-11-20" }), false);
const done = { ...base, id: "done", checked: true },
  other = { ...base, id: "other" };
const inputs = [base, done, other],
  before = JSON.stringify(inputs);
const changed = bulkUpdateTasks(
  inputs,
  ["a", "done"],
  { type: "category", category: "personal" },
  "2026-11-19",
);
assert.equal(changed[0].category, "personal");
assert.equal(changed[1], done);
assert.equal(changed[2], other);
assert.equal(JSON.stringify(inputs), before);
const dated = bulkUpdateTasks(
  [{ ...base, inbox: true }],
  ["a"],
  { type: "date", date: "2026-11-21" },
  "2026-11-19",
);
assert.equal(dated[0].inbox, false);
assert.equal(dated[0].dueDate, "2026-11-21");
assert.match(dated[0].meta, /Custom context #finance/);
assert.equal(bulkUpdateTasks(inputs, ["a"], { type: "date", date: "bad" }, "2026-11-19"), inputs);
const repeat = {
  ...base,
  dueDate: "2026-11-19",
  recurrence: { frequency: "daily", interval: 1 },
  documents: [
    { id: "doc", name: "Link", url: "https://example.invalid", uploadedAt: "2026-11-19T00:00:00Z" },
  ],
  tags: ["finance"],
  projectName: "Launch",
  milestone: "Start",
};
const completed = bulkUpdateTasks([repeat], ["a", "a"], { type: "complete" }, "2026-11-19", 100);
assert.equal(completed.length, 2);
assert.equal(completed[0].checked, true);
assert.equal(completed[1].checked, false);
assert.deepEqual(completed[0].documents, repeat.documents);
assert.equal(completed[1].documents, undefined);
assert.equal(validTask(repeat), true);
assert.equal(validTask({ ...base, inbox: true, dueDate: "2026-11-20" }), false);
assert.equal(validTask({ ...base, tags: ["bad tag"] }), false);
assert.equal(validTask({ ...base, documents: [{ id: "bad" }] }), false);
const groups = taskProjectGroups([
  { ...base, projectName: "Launch", milestone: "Start" },
  { ...done, projectName: "launch", milestone: "Start" },
]);
assert.equal(groups.length, 1);
assert.equal(groups[0].completed, 1);
assert.equal(groups[0].milestones[0].total, 2);
console.log(
  "Passed: legacy-safe inbox opt-in, normalized and legacy tags, selected-only bulk changes, recurrence/history preservation, project milestones, context preservation, and attachment validation.",
);
const { undoRecords } = load("lib/undoRecords.ts");
assert.deepEqual(undoRecords(changed, inputs, changed), inputs);
const afterComplete = bulkUpdateTasks([repeat], ["a"], { type: "complete" }, "2026-11-19", 100);
assert.deepEqual(undoRecords(afterComplete, [repeat], afterComplete), [repeat]);
const { editTaskOccurrences } = load("lib/taskRecurrence.ts");
const future = { ...repeat, id: "future", recurrenceSeriesId: "a", dueDate: "2026-11-20" };
const edits = editTaskOccurrences(
  [repeat, future],
  repeat.id,
  { ...repeat, tags: ["college"], projectName: "Updated project", milestone: "Next" },
  "future",
);
assert.deepEqual(edits[1].tags, ["college"]);
assert.equal(edits[1].projectName, "Updated project");
assert.equal(edits[1].dueDate, future.dueDate);
assert.deepEqual(edits[1].documents, future.documents);
console.log(
  "Passed: bulk Undo, generated-occurrence Undo, and future-scope metadata edits with preserved dates and existing attachments.",
);
const { snoozeTask } = load("lib/taskSnooze.ts");
const snoozed = snoozeTask([{ ...base, inbox: true }], base.id, "2026-11-21", "2026-11-19");
assert.equal(snoozed[0].inbox, false);
assert.equal(validTask(snoozed[0]), true);
console.log("Passed: scheduling an inbox task leaves the inbox with a valid dated record.");
const legacyProject = { ...base, category: "project" },
  projectBefore = JSON.stringify(legacyProject);
assert.deepEqual(taskTags(legacyProject), ["project", "finance"]);
assert.equal(JSON.stringify(legacyProject), projectBefore);
assert.deepEqual(taskTags({ ...base, tags: ["project", "college"], category: "project" }), [
  "project",
  "college",
]);
assert.deepEqual(taskTags({ ...base, tags: [], projectName: "Spendo" }), ["project"]);
assert.deepEqual(taskTags({ ...base, tags: [], projectName: "  " }), []);
console.log(
  "Passed: derived project tags for legacy categories and named groups, explicit tag deduplication, and unchanged source records.",
);
