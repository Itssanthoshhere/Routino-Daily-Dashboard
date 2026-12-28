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
const { projectHealth, saveReviewNote, recordSubscriptionDecisions } = load(
    "lib/workspaceInsights.ts",
  ),
  { isSubscription } = load("lib/subscriptionValidation.ts"),
  { isQuickLink } = load("lib/workspaceValidation.ts");
const task = {
    id: "a",
    title: "Demo task",
    meta: "Work",
    checked: false,
    priority: false,
    createdAt: 1,
    projectName: "Demo",
    milestone: "Draft",
    dueDate: "2026-12-02",
  },
  blocked = { ...task, id: "b", title: "Blocked task", dependsOn: ["missing"] },
  done = { ...task, id: "c", checked: true };
const tasks = [task, blocked, done],
  before = JSON.stringify(tasks);
const health = projectHealth(
  tasks,
  [{ project: "demo", milestone: "Draft", date: "2026-12-01" }],
  "2026-12-03",
)[0];
assert.equal(health.overdue.length, 2);
assert.equal(health.blocked.length, 1);
assert.equal(health.lateTargets.length, 1);
assert.deepEqual(
  health.next.map((t) => t.id),
  ["a"],
);
assert.equal(JSON.stringify(tasks), before);
const link = {
  id: "link",
  title: "Demo",
  url: "https://example.test",
  subtitle: "Demo",
  iconName: "link",
  available: true,
  readLater: true,
  readingStatus: "unread",
};
const noted = saveReviewNote(link, "  Learned something  ");
assert.equal(noted.readingReviewNote, "Learned something");
assert.equal(noted.readingStatus, "unread");
assert.equal(link.readingReviewNote, undefined);
assert.equal(saveReviewNote(noted, "").readingReviewNote, undefined);
assert.throws(() => saveReviewNote(link, "x".repeat(2001)));
const subscription = {
  id: "s",
  name: "Demo",
  amount: 100,
  currency: "INR",
  cycle: "monthly",
  renewalDate: "2026-12-10",
  status: "active",
  category: "Tools",
  notes: "",
};
const chosen = {
  ...subscription,
  renewalDecision: "keep",
  renewalDecisionDate: "2026-12-10",
  renewalDecisionReason: "Useful",
};
const recorded = recordSubscriptionDecisions(
  [subscription],
  [chosen],
  new Date("2026-12-03T12:00:00Z"),
)[0];
assert.equal(recorded.decisionHistory.length, 1);
assert(isSubscription(recorded));
assert.equal(recorded.status, "active");
assert.equal(recorded.payments, undefined);
assert.equal(
  recordSubscriptionDecisions([recorded], [{ ...recorded, notes: "Unrelated edit" }])[0]
    .decisionHistory.length,
  1,
);
const next = recordSubscriptionDecisions(
  [recorded],
  [{ ...recorded, renewalDecision: "cancel", renewalDecisionReason: "No longer used" }],
)[0];
assert.equal(next.decisionHistory.length, 2);
assert.equal(next.decisionHistory[0].reason, "Useful");
assert.equal(subscription.decisionHistory, undefined);
assert(
  !isSubscription({
    ...recorded,
    decisionHistory: [{ ...recorded.decisionHistory[0], reason: "x".repeat(1001) }],
  }),
);
assert.throws(() =>
  recordSubscriptionDecisions(
    [{ ...recorded, decisionHistory: Array(200).fill(recorded.decisionHistory[0]) }],
    [{ ...recorded, renewalDecision: "later" }],
  ),
);
console.log(
  "Passed: project blockers/overdue targets/action order, immutable bounded review notes, append-only bounded decision reasons/history, no duplicate events for unrelated edits and unchanged billing/payment data.",
);
