const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const fixture = { exports: {} };
new Function(
  "module",
  "exports",
  ts.transpileModule(fs.readFileSync("lib/taskDuplicates.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText,
)(fixture, fixture.exports);
const { findTaskDuplicates: find, duplicateWarningKey: key } = fixture.exports;
const task = (id, title, extra = {}) => ({
  id,
  title,
  checked: false,
  priority: false,
  meta: "",
  createdAt: 0,
  ...extra,
});
const tasks = [
  task("1", "Submit GST return"),
  task("2", "Call dentist", { checked: true }),
  task("3", "Skipped task", { skipped: true }),
];
assert.deepEqual(
  find(" SUBMIT gst return! ", tasks).map((t) => t.id),
  ["1"],
);
assert.equal(find("Call dentist", tasks).length, 0);
assert.equal(find("Skipped task", tasks).length, 0);
assert.equal(find(" ", tasks).length, 0);
assert.equal(find("Buy milk", [task("4", "Buy bread")]).length, 0);
assert.equal(
  find("Review weekly project status report", [task("5", "Review weekly project status")]).length,
  1,
);
assert.equal(find("Learn C++", [task("6", "Learn C#")]).length, 0);
assert.notEqual(key("A", tasks), key("B", tasks));
assert.equal(key("A", tasks), key("A", [...tasks].reverse()));
assert.notEqual(key("A", tasks), key("A", tasks.slice(1)));
assert.deepEqual(tasks[0], task("1", "Submit GST return"));
console.log(
  "Passed: exact and conservative similar matches, completed/skipped exclusions, punctuation, distinct short tasks, consent keys, and source preservation.",
);
