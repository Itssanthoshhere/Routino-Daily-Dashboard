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

const { taskRecurrencePreview: preview } = load("lib/taskRecurrencePreview.ts");
const { completeRepeatingTask } = load("lib/taskRecurrence.ts");
assert.deepEqual(preview("2026-12-02", { frequency: "weekdays", interval: 1 }, "2026-12-02"), [
  "2026-12-03",
  "2026-12-04",
  "2026-12-07",
  "2026-12-08",
  "2026-12-09",
]);
assert.deepEqual(preview("2027-01-31", { frequency: "monthly", interval: 1 }, "2027-01-31"), [
  "2027-02-28",
  "2027-03-31",
  "2027-04-30",
  "2027-05-31",
  "2027-06-30",
]);
assert.deepEqual(preview("2028-02-29", { frequency: "yearly", interval: 1 }, "2028-02-29"), [
  "2029-02-28",
  "2030-02-28",
  "2031-02-28",
  "2032-02-29",
  "2033-02-28",
]);
assert.deepEqual(preview("2026-12-01", { frequency: "weekly", interval: 2 }, "2026-12-02"), [
  "2026-12-15",
  "2026-12-29",
  "2027-01-12",
  "2027-01-26",
  "2027-02-09",
]);
assert.deepEqual(
  preview("2026-12-01", { frequency: "daily", interval: 1, until: "2026-12-04" }, "2026-12-02"),
  ["2026-12-03", "2026-12-04"],
);
for (const [due, rule, today] of [
  [undefined, { frequency: "daily", interval: 1 }, "2026-12-02"],
  ["2026-11-31", { frequency: "daily", interval: 1 }, "2026-12-02"],
  ["2026-12-02", { frequency: "daily", interval: 0 }, "2026-12-02"],
  ["2026-12-02", { frequency: "daily", interval: 1, paused: true }, "2026-12-02"],
  ["2026-12-02", { frequency: "daily", interval: 1, until: "2026-12-02" }, "2026-12-02"],
  ["9999-12-31", { frequency: "yearly", interval: 365 }, "9999-12-31"],
])
  assert.deepEqual(preview(due, rule, today), []);
const rule = { frequency: "monthly", interval: 1, anchorDate: "2027-01-31" };
assert.equal(preview("2027-02-28", rule, "2027-02-28")[0], "2027-03-31");
const task = {
  id: "example",
  title: "Example",
  meta: "Work",
  checked: false,
  priority: false,
  createdAt: 1,
  dueDate: "2027-01-31",
  recurrence: { frequency: "monthly", interval: 1 },
};
const before = JSON.stringify(task),
  dates = preview(task.dueDate, task.recurrence, "2027-01-31");
let current = task;
for (const expected of dates) {
  const result = completeRepeatingTask([current], current.id, current.dueDate.slice(0, 10), 1);
  current = result[1];
  assert.equal(current.dueDate, expected);
}
assert.equal(JSON.stringify(task), before);
assert(
  preview("2026-12-02T20:00:00Z", { frequency: "daily", interval: 1 }, "2026-12-02").every((date) =>
    date.endsWith("T20:00:00Z"),
  ),
);
console.log(
  "Repeat previews passed: weekdays, month-end anchors, leap years, intervals, end dates, pauses, overdue skips, timestamps, invalid bounds, immutable inputs and agreement with task creation",
);
