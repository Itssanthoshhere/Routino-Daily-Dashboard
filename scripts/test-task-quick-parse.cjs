const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const fixture = { exports: {} };
new Function(
  "module",
  "exports",
  ts.transpileModule(fs.readFileSync("lib/taskQuickParse.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText,
)(fixture, fixture.exports);
const { parseTaskQuickAdd: parse, quickTaskContext } = fixture.exports;
const now = new Date(2026, 10, 18, 10);
let task = parse("Submit GST return next Tuesday at 3pm !high #finance", now);
assert.equal(task.title, "Submit GST return");
assert.equal(task.dueDate, "2026-11-24");
assert.equal(task.time, "15:00");
assert.equal(task.priority, true);
assert.deepEqual(task.tags, ["finance"]);
assert.match(quickTaskContext(task, "Work"), /15:00.*#finance/);
for (const [phrase, expected] of [
  ["tomorrow", "2026-11-19"],
  ["in 3 days", "2026-11-21"],
  ["friday 4pm", "2026-11-20"],
  ["next week", "2026-11-25"],
  ["today", "2026-11-18"],
]) {
  const result = parse(`Write report ${phrase}`, now);
  assert.equal(result.dueDate, expected);
  assert.equal(result.title, "Write report");
}
assert.equal(parse("Call wednesday", now).dueDate, "2026-11-25");
assert.equal(parse("Pay tomorrow", new Date(2026, 11, 31)).dueDate, "2027-01-01");
assert.equal(parse("Pay in 2 days", new Date(2024, 1, 28)).dueDate, "2024-03-01");
assert.equal(parse("Invalid 2026-02-30 at 25:00", now).title, "Invalid 2026-02-30 at 25:00");
assert.equal(parse("Write C# example !higher #123", now).title, "Write C# example !higher #123");
assert.equal(parse("Meet at 12am", now).time, "00:00");
assert.equal(parse("Meet at 12pm", now).time, "12:00");
assert.equal(parse("Meet at 23:45", now).time, "23:45");
assert.equal(parse("Do work !high !low #work", now).priority, false);
assert.equal(parse("Do work #personal", now).category, "personal");
assert.deepEqual(parse("Do #finance #finance", now).tags, ["finance"]);
assert.equal(parse("tomorrow !high #work", now).title, "");
assert.equal(parse("Keep original text", now).title, "Keep original text");
console.log(
  "Passed: task title cleanup, local relative dates, weekdays, midnight/noon, invalid input preservation, priority, categories, custom tags, and calendar boundaries.",
);
const literal = "Review Friday at 4pm !high #personal #finance";
const dismissedDate = parse(literal, now, ["date"]);
assert.equal(dismissedDate.title, "Review Friday");
assert.equal(dismissedDate.dueDate, undefined);
assert.equal(dismissedDate.time, "16:00");
const dismissedAll = parse(literal, now, ["date", "time", "priority", "category", "tag:finance"]);
assert.equal(dismissedAll.title, literal);
assert.equal(dismissedAll.priority, undefined);
assert.equal(dismissedAll.category, undefined);
assert.deepEqual(dismissedAll.tags, []);
assert.equal(parse(literal, now, []).title, "Review");
assert.equal(parse("Call #finance #finance", now, ["tag:finance"]).title, "Call #finance #finance");
assert.equal(parse("Call !high !normal", now, ["priority"]).title, "Call !high !normal");
console.log(
  "Passed: dismissals preserve literal phrases, suppress implicit dates, retain independent detections, and restore clean parsing.",
);
