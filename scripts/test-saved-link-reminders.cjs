const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript"),
  zlib = require("node:zlib");
function loader(mocks = {}) {
  const cache = {};
  return function load(file) {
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
    )(
      (name) =>
        mocks[name] || (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
      m,
      m.exports,
    );
    return m.exports;
  };
}
const load = loader();
const { unifiedReminders } = load("lib/unifiedReminders.ts");
const { workspaceNotifications } = load("lib/workspaceNotifications.ts");
const { browserReminderCandidates } = load("lib/browserReminderCandidates.ts");
const { reminderOccurrence } = load("lib/reminderSnooze.ts");
const { validLink } = load("lib/workspaceValidation.ts");
const airtel = { plan: null, records: [], deletedIds: [] };
const link = {
  id: "saved-example",
  title: "Example recipe",
  subtitle: "Try later",
  url: "https://example.test/recipe",
  iconName: "link",
  available: true,
  readLater: true,
  readingStatus: "unread",
  readingReminderDate: "2026-12-03",
};
const snapshot = JSON.stringify(link),
  now = new Date("2026-12-03T12:00:00").getTime();
const reminders = (links, today = "2026-12-03") =>
  unifiedReminders([], [], airtel, {}, today, 30, links);
assert(validLink(link));
assert(validLink({ ...link, readingReminderDate: undefined }));
assert(!validLink({ ...link, readingReminderDate: "2026-02-30" }));
assert.equal(reminders([link])[0].target, "saved");
assert.equal(reminders([link])[0].savedLinkId, link.id);
assert.equal(reminders([{ ...link, readingReminderDate: undefined }]).length, 0);
assert.equal(reminders([{ ...link, readingStatus: "read", read: true }]).length, 0);
assert.equal(reminders([{ ...link, available: false }]).length, 0);
assert.equal(reminders([{ ...link, readingReminderDate: "2027-01-04" }]).length, 0);
assert.equal(reminders([link], "2026-12-04").length, 1, "Missed reminders remain in the inbox");
const alerts = (today, links, snoozes = [], clock = now) =>
  browserReminderCandidates([], [], airtel, today, clock, {}, snoozes, links);
assert.equal(alerts("2026-12-02", [link]).length, 0);
assert.equal(alerts("2026-12-03", [link]).length, 1);
assert.equal(
  alerts("2026-12-04", [link], [], now + 86400000).length,
  0,
  "No automatic next-day browser nudge",
);
const snooze = {
  key: reminderOccurrence("saved:" + link.id, link.readingReminderDate),
  until: new Date(now + 3600000).toISOString(),
};
assert.equal(alerts("2026-12-03", [link], [snooze]).length, 0);
const resumed = alerts("2026-12-03", [link], [snooze], now + 3600001)[0];
assert(resumed.id.includes("after-snooze"));
assert.equal(
  alerts("2026-12-03", [{ ...link, readingStatus: "read" }], [snooze], now + 3600001).length,
  0,
);
assert.equal(
  workspaceNotifications(
    [],
    [],
    { ...airtel, plan: { id: "plan", endDate: "2026-12-03" } },
    "2026-12-03",
    {},
    [],
    now,
    [],
  ).filter((item) => item.savedLinkId).length,
  0,
  "Unrelated expiry alerts are not relabelled as saved links",
);
assert.equal(JSON.stringify(link), snapshot, "Source records never mutate");
console.log(
  "Passed: explicit dates, date validation, review suppression, missed dates, no daily nudges, snooze delivery and source isolation.",
);
