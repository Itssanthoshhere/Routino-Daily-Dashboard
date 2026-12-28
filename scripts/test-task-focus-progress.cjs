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

const { taskFocusMinutes } = load("lib/focusWorkspace.ts");
const now = new Date(2026, 11, 2, 12),
  stamp = new Date(2026, 11, 2, 0, 10).toISOString();
const session = {
  id: "one",
  kind: "session",
  taskId: "task",
  taskTitle: "Example",
  minutes: 25,
  completedAt: stamp,
};
const records = [
  session,
  { ...session, id: "two", minutes: 15 },
  { ...session, id: "old", completedAt: new Date(2026, 11, 1, 23, 59).toISOString() },
  { ...session, id: "other", taskId: "another" },
  { ...session, id: "unassigned", taskId: undefined },
  session,
  { ...session, id: "invalid", minutes: NaN },
];
const before = JSON.stringify(records);
assert.equal(taskFocusMinutes(records, "task", now), 40);
assert.equal(taskFocusMinutes(records, "missing", now), 0);
assert.equal(taskFocusMinutes(records, "task", new Date(2026, 11, 3, 0, 1)), 0);
assert.equal(JSON.stringify(records), before);
console.log("Task focus local-day totals passed");
