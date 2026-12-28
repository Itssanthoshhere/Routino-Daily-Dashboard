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

const { weeklyReview } = load("lib/weeklyReview.ts");
const now = new Date(2026, 11, 2, 12),
  task = {
    id: "done",
    title: "Example",
    meta: "Work",
    checked: true,
    priority: false,
    createdAt: 1,
    activity: [{ action: "Completed", at: new Date(2026, 10, 30, 9).getTime() }],
  };
const tasks = [
  task,
  task,
  { ...task, id: "undated", activity: undefined },
  { ...task, id: "reopened", checked: false },
  { ...task, id: "skipped", skipped: true },
  {
    ...task,
    id: "future",
    activity: [{ action: "Completed", at: new Date(2026, 11, 2, 18).getTime() }],
  },
  {
    ...task,
    id: "old",
    activity: [{ action: "Completed", at: new Date(2026, 10, 29, 23, 59).getTime() }],
  },
  { ...task, id: "due", checked: false, activity: [], dueDate: "2026-12-02" },
  { ...task, id: "overdue", checked: false, activity: [], dueDate: "2026-12-01" },
  { ...task, id: "priority", checked: false, priority: true },
  { ...task, id: "invalid", checked: false, dueDate: "2026-11-31" },
];
const session = {
  id: "focus",
  kind: "session",
  taskTitle: "Example",
  minutes: 25,
  completedAt: new Date(2026, 10, 30, 0, 1).toISOString(),
};
const focus = [
  session,
  session,
  { ...session, id: "old", completedAt: new Date(2026, 10, 29, 23, 59).toISOString() },
  { ...session, id: "future", completedAt: new Date(2026, 11, 2, 18).toISOString() },
  { ...session, id: "bad", minutes: NaN },
];
const habit = {
  id: "daily",
  name: "Daily",
  streak: 0,
  completedDates: ["2026-11-30", "2026-11-30", "2026-12-01", "2026-12-03", "bad"],
  pauses: [{ id: "pause", start: "2026-12-01", end: "2026-12-01", reason: "" }],
};
const habits = [
  habit,
  { ...habit, id: "weekly", target: { frequency: "weekly", count: 3 } },
  { ...habit, id: "paused", pauses: [{ id: "all", start: "2026-11-30", reason: "" }] },
  { ...habit, id: "counter", trackingMode: "days-since" },
];
const plan = {
  id: "today",
  name: "Example renewal",
  amount: 1,
  currency: "INR",
  cycle: "monthly",
  status: "active",
  category: "Music",
  notes: "",
  renewalDate: "2026-12-02",
};
const plans = [
  plan,
  { ...plan, id: "end", renewalDate: "2026-12-08" },
  { ...plan, id: "after", renewalDate: "2026-12-09" },
  { ...plan, id: "overdue", renewalDate: "2026-12-01" },
  { ...plan, id: "invalid", renewalDate: "2026-12-32" },
  { ...plan, id: "bundle", cycle: "bundled" },
  { ...plan, id: "once", cycle: "one-time" },
  { ...plan, id: "unknown", cycle: "unknown" },
  { ...plan, id: "cancelled", status: "cancelled" },
];
const before = JSON.stringify({ tasks, focus, habits, plans });
const r = weeklyReview(tasks, focus, habits, plans, now);
assert.equal(r.start, "2026-11-30");
assert.equal(r.today, "2026-12-02");
assert.equal(r.renewalEnd, "2026-12-08");
assert.deepEqual(
  r.completed.map((t) => t.id),
  ["done"],
);
assert.equal(r.minutes, 25);
assert.equal(r.sessions, 1);
assert.deepEqual(
  r.priorities.map((t) => t.id),
  ["overdue", "priority", "due"],
);
assert.deepEqual(
  r.habitProgress.map((h) => [h.habit.id, h.count, h.required, h.paused]),
  [
    ["daily", 1, 2, false],
    ["weekly", 1, 3, false],
    ["paused", 0, 0, true],
  ],
);
assert.equal(r.checkIns, 2);
assert.deepEqual(
  r.renewals.map((p) => p.id),
  ["today", "end"],
);
assert.equal(JSON.stringify({ tasks, focus, habits, plans }), before);
assert.equal(weeklyReview([], [], [], [], new Date(2027, 0, 1, 12)).start, "2026-12-28");
assert.equal(weeklyReview([], [], [], [], new Date(2026, 2, 8, 12)).start, "2026-03-02");
assert.equal(weeklyReview([], [], [], [], new Date(2026, 2, 9, 0, 1)).start, "2026-03-09");
console.log(
  "Weekly review passed: local week boundaries, DST/year rollover, dated completions, unique valid focus records, pause-aware targets, seven-day renewals and immutable inputs",
);
