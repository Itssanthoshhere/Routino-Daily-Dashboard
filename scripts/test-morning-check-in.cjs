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
const { recentCheckInMail, likelyOpportunity, opportunityTask, existingOpportunity } =
  load("lib/morningCheckIn.ts");
const now = Date.parse("2026-12-03T09:00:00+05:30"),
  message = {
    id: "example",
    subject: "Graduate internship hiring",
    snippet: "Applications open",
    date: new Date(now - 10000).toISOString(),
    source: "google",
  };
const before = JSON.stringify(message);
assert(likelyOpportunity(message));
assert(
  !likelyOpportunity({
    ...message,
    subject: "Application performance report",
    snippet: "Riverbank walk",
  }),
);
assert.equal(
  recentCheckInMail(
    [
      message,
      message,
      { ...message, id: "old", date: new Date(now - 8 * 86400000).toISOString() },
      { ...message, id: "outlook", source: "outlook" },
      { ...message, id: "future", date: new Date(now + 1).toISOString() },
      { ...message, id: "invalid", date: "no date" },
    ],
    now,
  ).length,
  1,
);
assert.equal(JSON.stringify(message), before);
const draft = {
    title: " Example role ",
    source: "College Outlook",
    link: "https://outlook.office.com/mail/",
    deadline: "2026-12-10",
  },
  task = opportunityTask(draft);
assert.equal(task.title, "Example role");
assert.deepEqual(task.tags, ["opportunity"]);
assert.equal(task.dueDate, "2026-12-10");
assert.equal(existingOpportunity(draft, [task]), task);
assert.equal(existingOpportunity({ ...draft, title: "Another role" }, [task]), undefined);
for (const link of ["javascript:alert(1)", "https://user:password@example.com", "not a link"])
  assert.throws(() => opportunityTask({ ...draft, link }));
assert.throws(() => opportunityTask({ ...draft, deadline: "2026-02-31" }));
assert.equal(opportunityTask({ ...draft, deadline: "" }).dueDate, undefined);
console.log(
  "Passed: recent Gmail scope, opportunity hints, immutable sources, task fields, dates, safe links and duplicate matching.",
);
