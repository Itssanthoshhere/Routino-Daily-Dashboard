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
const { opportunityStages, validOpportunityProgress } = load("lib/opportunityProgress.ts"),
  { workspaceValidationError } = load("lib/workspaceValidation.ts");
const task = {
  id: "example",
  title: "Example role",
  meta: "Opportunity",
  tags: ["opportunity"],
  priority: false,
  checked: false,
  createdAt: 1,
  dueDate: "2026-12-10",
};
const before = JSON.stringify(task);
for (const stage of opportunityStages) {
  const progress = { stage, followUpDate: "2026-12-05" };
  assert(validOpportunityProgress(progress));
  assert.equal(
    workspaceValidationError({ tasks: [{ ...task, opportunityProgress: progress }] }),
    null,
  );
}
for (const progress of [
  { stage: "Unknown" },
  { stage: "Applied", followUpDate: "2026-02-31" },
  { stage: "Applied", followUpDate: null },
  [],
  null,
])
  assert(!validOpportunityProgress(progress));
assert.equal(workspaceValidationError({ tasks: [task] }), null);
assert.equal(JSON.stringify(task), before);
assert(validOpportunityProgress({ stage: "Closed" }));
console.log(
  "Passed: every application stage, optional valid dates, invalid field rejection, legacy task compatibility and immutable data.",
);
