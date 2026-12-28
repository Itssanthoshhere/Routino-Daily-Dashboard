const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const loaded = {};
function load(file) {
  if (loaded[file]) return loaded[file].exports;
  const module = { exports: {} };
  loaded[file] = module;
  new Function(
    "require",
    "module",
    "exports",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
  )(
    (name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
    module,
    module.exports,
  );
  return module.exports;
}

const { focusStartAllowed, renewalReminderStart } = load("lib/reminderTiming.ts");
const { meetingActionKey, hasMeetingAction } = load("lib/meetingActions.ts");
const { habitCounter, typingPracticeSummary } = load("lib/habitCounter.ts");
const typing = {
  name: "Typing",
  streak: 99,
  completedDates: [
    "2026-12-06",
    "2026-12-07",
    "2026-12-07",
    "2026-12-08",
    "2026-02-30",
    "2025-01-01",
  ],
};
const typingBefore = JSON.stringify(typing);
assert.deepEqual(typingPracticeSummary(typing, new Date(2026, 11, 7, 12)), {
  total: 3,
  week: 1,
  today: true,
  streak: 2,
});
assert.equal(habitCounter(typing, new Date(2026, 11, 7, 12)), "3 practice days");
assert.equal(
  habitCounter({ ...typing, name: "Reading" }, new Date(2026, 11, 7, 12)),
  "99 days streak",
);
assert.match(
  habitCounter({ ...typing, trackingMode: "days-since" }, new Date(2026, 11, 7, 12)),
  /since last done/,
);
assert.equal(JSON.stringify(typing), typingBefore);
assert.deepEqual(
  typingPracticeSummary({ ...typing, completedDates: [] }, new Date(2026, 11, 7, 12)),
  { total: 0, week: 0, today: false, streak: 0 },
);
const haircut = {
  name: "Haircut",
  streak: 8,
  trackingMode: "daily",
  counterStartDate: "2026-11-11",
  completedDates: ["2026-11-11", "2026-11-18"],
};
assert.match(
  habitCounter(haircut, new Date(2026, 10, 18)),
  /^8 days streak · 7 days since haircut/,
);
assert.match(
  habitCounter(haircut, new Date(2026, 10, 19)),
  /^8 days streak · 8 days since haircut/,
);
assert.equal(
  habitCounter({ ...haircut, counterStartDate: undefined }, new Date(2026, 10, 18)),
  "8 days streak",
);
assert.equal(habitCounter({ ...haircut, counterStartDate: "2026-02-30" }), "8 days streak");
assert.match(
  habitCounter(
    { ...haircut, trackingMode: "days-since", counterStartDate: undefined },
    new Date(2026, 10, 19),
  ),
  /^1 day since last done/,
);
assert.equal(
  haircut.completedDates.length,
  2,
  "Counter rendering must not fabricate completion dates",
);
const now = new Date("2026-11-17T10:00:04Z");
assert.equal(focusStartAllowed(new Date("2026-11-17T10:00:00Z"), now.getTime()), true);
assert.equal(focusStartAllowed(new Date(now.getTime() - 300001), now.getTime()), false);
assert.equal(focusStartAllowed(new Date("invalid"), now.getTime()), false);
const localNow = new Date(2026, 10, 17, 10);
assert.equal(renewalReminderStart("2026-11-17", localNow).getTime(), localNow.getTime() + 900000);
assert.equal(renewalReminderStart("2026-11-16", localNow).getTime(), localNow.getTime() + 900000);
assert.equal(
  renewalReminderStart("2026-11-18", localNow).getTime(),
  new Date(2026, 10, 18, 9).getTime(),
);
assert.equal(
  hasMeetingAction(
    [{ meta: "Edited metadata", meetingActionKey: meetingActionKey("note", "action") }],
    "note",
    "action",
  ),
  true,
);
assert.equal(
  hasMeetingAction([{ meta: "Meeting note: note · Action: action" }], "note", "action"),
  true,
);
assert.equal(
  hasMeetingAction(
    [{ meta: "", meetingActionKey: meetingActionKey("other", "action") }],
    "note",
    "action",
  ),
  false,
);
console.log(
  "Passed: immediate booking grace boundary, same-day/past reminder fallback, future reminders, edited-task source identity, legacy task matching.",
);
