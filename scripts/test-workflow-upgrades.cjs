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
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
  )((name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)), m, m.exports);
  return m.exports;
}
const { validTask, validNote, validHabit } = load("lib/workspaceValidation.ts");
const task = {
  id: "t",
  title: "Demo task",
  meta: "Work",
  checked: false,
  priority: false,
  createdAt: 1,
};
assert(validTask(task));
for (const estimatedMinutes of [1, 35, 360]) assert(validTask({ ...task, estimatedMinutes }));
for (const estimatedMinutes of [0, -1, 1.5, 361, NaN])
  assert(!validTask({ ...task, estimatedMinutes }));
const { recordedTaskMinutes, validFocusRecord, defaultFocusPreferences } =
  load("lib/focusWorkspace.ts");
const session = {
  id: "s",
  kind: "session",
  taskId: "t",
  taskTitle: "Demo",
  minutes: 25,
  completedAt: "2026-12-02T09:00:00Z",
};
assert.equal(
  recordedTaskMinutes(
    [
      session,
      session,
      { ...session, id: "s2", taskId: "other" },
      { ...session, id: "bad", minutes: NaN },
    ],
    "t",
  ),
  25,
);
assert(validFocusRecord({ ...defaultFocusPreferences, weeklyGoalMinutes: 300 }));
for (const weeklyGoalMinutes of [0, 1.5, 10081])
  assert(!validFocusRecord({ ...defaultFocusPreferences, weeklyGoalMinutes }));
const { weeklyReview } = load("lib/weeklyReview.ts");
assert.equal(weeklyReview([], [session], [], [], new Date("2026-12-03T12:00:00Z")).minutes, 25);
const { habitActive, habitWeek, pauseAwareStreak, validHabitPlanning } =
  load("lib/habitTargets.ts");
const habit = {
  id: "h",
  name: "Demo",
  streak: 99,
  target: { frequency: "weekdays", count: 3, days: [1, 3, 5] },
  completedDates: ["2026-11-30", "2026-12-02", "2026-12-01"],
};
assert(validHabit(habit));
assert(habitActive(habit, "2026-12-02"));
assert(!habitActive(habit, "2026-12-03"));
assert.equal(pauseAwareStreak(habit, "2026-12-03"), 2);
assert.equal(habitWeek(habit, "2026-12-03").count, 2);
assert.equal(habitWeek(habit, "2026-12-03").required, 3);
assert.equal(
  habitWeek({ ...habit, pauses: [{ id: "p", start: "2026-12-04", reason: "" }] }, "2026-12-03")
    .required,
  2,
);
assert(!validHabitPlanning({ target: { frequency: "weekdays", count: 0, days: [] } }));
assert(!validHabitPlanning({ target: { frequency: "weekdays", count: 2, days: [1, 1] } }));
assert.equal(habit.completedDates.length, 3);
const { scenarioSubscriptions } = load("lib/forecastScenario.ts");
const plans = [
  {
    id: "a",
    amount: 69,
    cycle: "monthly",
    status: "active",
    payments: [{ date: "2026-12-01", amount: 69 }],
  },
  { id: "b", amount: 2, cycle: "yearly", status: "active" },
];
const before = JSON.stringify(plans);
const simulated = scenarioSubscriptions(plans, {
  a: { mode: "change", amount: "99", cycle: "yearly" },
  b: { mode: "exclude" },
});
assert.equal(simulated[0].amount, 99);
assert.equal(simulated[1].status, "cancelled");
assert.deepEqual(simulated[0].payments, plans[0].payments);
assert.equal(JSON.stringify(plans), before);
assert.throws(() =>
  scenarioSubscriptions(plans, { a: { mode: "change", amount: "NaN", cycle: "monthly" } }),
);
assert.throws(() =>
  scenarioSubscriptions(plans, { a: { mode: "change", amount: "", cycle: "monthly" } }),
);
const { workspaceHealth } = load("lib/dataHealth.ts");
const doc = {
  id: "d",
  name: "External",
  url: "https://example.test/document",
  uploadedAt: "2026-12-01",
};
const health = workspaceHealth({
  tasks: [{ ...task, documents: [doc] }],
  notes: [{ id: "n", title: "", content: "Text" }],
  subscriptions: [],
});
assert.deepEqual(health.issues.find((i) => i.id === "task-date:t").target, {
  kind: "task",
  id: "t",
});
assert.deepEqual(health.issues.find((i) => i.id === "note-title:n").target, {
  kind: "note",
  id: "n",
});
assert.deepEqual(health.issues.find((i) => i.id.startsWith("external:")).target, {
  kind: "task",
  id: "t",
});
(async () => {
  const { updateNoteWithVersion, validNoteVersions } = load("lib/noteVersions.ts");
  const { encryptPayload, decryptPayload } = load("lib/crypto.ts");
  const original = { id: "n", title: "Before", content: "Before body", updatedAt: 1 };
  const updated = updateNoteWithVersion(original, { title: "After", content: "After body" }, 2);
  assert.equal(updated.versions[0].content, "Before body");
  assert.equal(original.versions, undefined);
  assert(validNote(updated));
  assert.equal(updateNoteWithVersion(updated, { pinned: true }, 3).versions.length, 1);
  const cipher = await encryptPayload(JSON.stringify({ text: "Private body" }), "demo-pin");
  const locked = updateNoteWithVersion(updated, { isEncrypted: true, content: cipher }, 4);
  assert.equal(locked.versions, undefined);
  const nextCipher = await encryptPayload(JSON.stringify({ text: "New private body" }), "demo-pin");
  const lockedNext = updateNoteWithVersion(locked, { content: nextCipher }, 5);
  assert(validNote(lockedNext));
  assert(!JSON.stringify(lockedNext.versions).includes("Private body"));
  assert.equal(
    JSON.parse(await decryptPayload(lockedNext.versions[0].content, "demo-pin")).text,
    "Private body",
  );
  assert(!validNoteVersions(updated.versions, true));
  assert(!validNote({ ...lockedNext, versions: updated.versions }));
  const oversized = updateNoteWithVersion(
    { ...updated, content: "x".repeat(500001) },
    { content: "small" },
    6,
  );
  assert.deepEqual(oversized.versions, updated.versions);
  let note = original;
  for (let i = 0; i < 25; i++) note = updateNoteWithVersion(note, { content: String(i) }, i + 2);
  assert.equal(note.versions.length, 20);
  assert.equal(
    JSON.stringify(original),
    JSON.stringify({ id: "n", title: "Before", content: "Before body", updatedAt: 1 }),
  );
  console.log(
    "Passed: task estimates, recorded focus/weekly targets, scheduled weekdays/pauses, temporary forecasts, health targets and bounded encrypted note versions preserve source data.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
