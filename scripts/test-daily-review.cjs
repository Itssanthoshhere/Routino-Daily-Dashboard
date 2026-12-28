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
const { dailyReview } = load("lib/dailyReview.ts");
const { localDay } = load("lib/taskDates.ts");
const now = new Date(2026, 11, 2, 20),
  today = localDay(now),
  tomorrow = "2026-12-03";
const task = {
  id: "done",
  title: "Completed today",
  meta: "Work",
  checked: true,
  priority: false,
  createdAt: 1,
  activity: [{ at: new Date(2026, 11, 2, 9).getTime(), action: "Completed" }],
};
const tasks = [
  task,
  {
    ...task,
    id: "old",
    activity: [{ at: new Date(2026, 11, 1, 9).getTime(), action: "Completed" }],
  },
  { ...task, id: "unknown", activity: undefined },
  { ...task, id: "reopened", checked: false },
  { ...task, id: "skipped", skipped: true },
  { ...task, id: "overdue", checked: false, dueDate: "2026-12-01" },
  { ...task, id: "invalid", checked: false, dueDate: "2026-11-31" },
  { ...task, id: "today", checked: false, dueDate: today },
];
const focus = [
  {
    id: "session",
    kind: "session",
    taskTitle: "Example",
    minutes: 25,
    completedAt: new Date(2026, 11, 2, 10).toISOString(),
  },
  {
    id: "old",
    kind: "session",
    taskTitle: "Old",
    minutes: 60,
    completedAt: new Date(2026, 11, 1, 10).toISOString(),
  },
  {
    id: "future",
    kind: "session",
    taskTitle: "Future",
    minutes: 30,
    completedAt: new Date(2026, 11, 3, 10).toISOString(),
  },
  {
    id: "bad",
    kind: "session",
    taskTitle: "Invalid",
    minutes: NaN,
    completedAt: now.toISOString(),
  },
];
const timed = (id, start, end, calendarId = "one") => ({
  id,
  calendarId,
  summary: id,
  start: { dateTime: start.toISOString() },
  end: { dateTime: end.toISOString() },
});
const overnight = timed("overnight", new Date(2026, 11, 2, 23, 30), new Date(2026, 11, 3, 1));
const early = timed("earlyUTC", new Date(2026, 11, 3, 0, 30), new Date(2026, 11, 3, 2));
const morning = timed("morning", new Date(2026, 11, 3, 10), new Date(2026, 11, 3, 11));
const events = [
  morning,
  overnight,
  early,
  morning,
  { ...morning, calendarId: "two" },
  timed("endsAtMidnight", new Date(2026, 11, 2, 22), new Date(2026, 11, 3)),
  { id: "all-day", start: { date: tomorrow }, end: { date: "2026-12-04" } },
  { id: "bad", start: { dateTime: "invalid" } },
];
const plan = {
  id: "later",
  name: "Example plan",
  amount: 69,
  currency: "INR",
  cycle: "monthly",
  status: "active",
  category: "Music",
  notes: "",
  renewalDate: tomorrow,
};
const subscriptions = [
  plan,
  { ...plan, id: "keep", renewalDecision: "keep", renewalDecisionDate: tomorrow },
  { ...plan, id: "cancel", renewalDecision: "cancel", renewalDecisionDate: tomorrow },
  { ...plan, id: "stale", renewalDecision: "keep", renewalDecisionDate: "2026-11-03" },
  { ...plan, id: "later-choice", renewalDecision: "later", renewalDecisionDate: tomorrow },
  { ...plan, id: "inactive", status: "cancelled" },
  { ...plan, id: "bundle", cycle: "bundled" },
  { ...plan, id: "distant", renewalDate: "2027-02-01" },
];
const before = JSON.stringify({ tasks, focus, events, subscriptions });
const result = dailyReview(tasks, focus, events, subscriptions, now);
assert.equal(result.today, today);
assert.equal(result.tomorrow, tomorrow);
assert.deepEqual(
  result.completed.map((t) => t.id),
  ["done"],
);
assert.deepEqual(
  result.overdue.map((t) => t.id),
  ["overdue"],
);
assert.equal(result.minutes, 25);
assert.equal(result.sessions, 1);
assert.equal(result.tomorrowEvents.length, 5);
assert(result.tomorrowEvents.some((e) => e.id === "overnight"));
assert(result.tomorrowEvents.some((e) => e.id === "earlyUTC"));
assert(!result.tomorrowEvents.some((e) => e.id === "endsAtMidnight"));
assert.equal(result.tomorrowEvents[0].id, "overnight");
assert.deepEqual(result.decisions.map((x) => x.subscription.id).sort(), [
  "later",
  "later-choice",
  "stale",
]);
assert.equal(JSON.stringify({ tasks, focus, events, subscriptions }), before);
const boundary = dailyReview([], [], [], [], new Date(2026, 11, 31, 23, 59));
assert.equal(boundary.tomorrow, "2027-01-01");
console.log(
  "Passed: recorded completion history, overdue/invalid dates, focus sessions, local-day UTC/overnight/exclusive-end events, calendar deduplication, renewal decision freshness, year rollover and immutable source records.",
);
