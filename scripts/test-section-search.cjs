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

const {
  taskSearchFields,
  subscriptionSearchFields,
  sectionSearchMatches: matches,
  sectionSearchExcerpt: excerpt,
} = load("lib/sectionSearch.ts");
const task = {
  title: "Example task",
  meta: "Work",
  tags: ["college"],
  projectName: "Orbit",
  milestone: "Launch",
  category: "work",
};
const plan = {
  name: "Example provider",
  planName: "Student annual",
  category: "Music",
  notes: "General note",
  payments: [{ notes: "Paid using voucher ABC[12] after renewal" }],
};
const before = JSON.stringify({ task, plan });
for (const q of [" orbit ", "#college", "LAUNCH"]) assert(matches(taskSearchFields(task), q));
for (const q of ["student", "voucher", "ABC[12]"])
  assert(matches(subscriptionSearchFields(plan), q));
assert(!matches(subscriptionSearchFields(plan), "ABC.12"));
assert(matches([], "   "));
assert.equal(excerpt(subscriptionSearchFields(plan), "voucher").label, "Payment note");
assert.equal(excerpt(taskSearchFields(task), "missing"), null);
assert.equal(excerpt([], ""), null);
assert.equal(JSON.stringify({ task, plan }), before);
console.log(
  "Section search passed: trimmed literal matching, project/tags, plan/payment context and immutable inputs",
);
