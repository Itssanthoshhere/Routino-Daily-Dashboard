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
const { dailyWorkload, effortSummary } = load("lib/workload.ts");
const { defaultFocusPreferences } = load("lib/focusWorkspace.ts");
const { localDay } = load("lib/taskDates.ts");
const now = new Date(2026, 11, 3, 12),
  day = localDay(now);
const tasks = [
  { id: "a", dueDate: day, estimatedMinutes: 60, meta: "", checked: false },
  { id: "b", dueDate: day, meta: "", checked: false },
  { id: "c", dueDate: day, estimatedMinutes: 20, checked: true },
  { id: "d", meta: "Today · Work", estimatedMinutes: 30, checked: false },
  { id: "e", meta: "Today", inbox: true, checked: false },
];
const ev = (start, end) => ({
  start: { dateTime: new Date(2026, 11, 3, start).toISOString() },
  end: { dateTime: new Date(2026, 11, 3, end).toISOString() },
});
const events = [ev(13, 15), ev(14, 16), { ...ev(17, 18), transparency: "transparent" }];
const before = JSON.stringify({ tasks, events });
assert.deepEqual(dailyWorkload(tasks, events, defaultFocusPreferences, now), {
  open: 3,
  estimated: 90,
  unknown: 1,
  recorded: 0,
  freeMinutes: 300,
});
assert.equal(
  dailyWorkload(
    tasks,
    [{ start: { date: day }, end: { date: localDay(new Date(2026, 11, 4)) } }],
    defaultFocusPreferences,
    now,
  ).freeMinutes,
  0,
);
assert.equal(JSON.stringify({ tasks, events }), before);
const { focusHistory, focusHistoryCsv } = load("lib/focusHistory.ts");
const session = {
  id: "s",
  kind: "session",
  taskId: "a",
  taskTitle: '=Demo, "project"',
  minutes: 25,
  completedAt: new Date(2026, 11, 3, 1).toISOString(),
};
assert.equal(
  focusHistory([session, session, { ...session, id: "bad", minutes: NaN }], "demo", day, day)
    .length,
  1,
);
assert.equal(focusHistory([session], "missing").length, 0);
assert(focusHistoryCsv([session]).includes('"\'=Demo, ""project"""'));
assert.equal(effortSummary(tasks, [session]).recorded, 25);
const { parseReminderPrivacy, inReminderQuietHours, reminderPrivacyKey } = load(
  "lib/browserReminderPrivacy.ts",
);
const settings = { quiet: true, start: "22:00", end: "08:00", privateText: true };
assert(inReminderQuietHours(settings, new Date(2026, 11, 3, 23)));
assert(inReminderQuietHours(settings, new Date(2026, 11, 3, 7)));
assert(!inReminderQuietHours(settings, new Date(2026, 11, 3, 8)));
assert(inReminderQuietHours({ ...settings, start: "08:00", end: "08:00" }, now));
assert(!parseReminderPrivacy("{bad").quiet);
assert.notEqual(reminderPrivacyKey("a@example.test"), reminderPrivacyKey("b@example.test"));
const { changeSavedLinkReminders } = load("lib/savedLinkReminders.ts");
const links = [{ id: "a", readingStatus: "read", readingReminderDate: "2026-01-01" }, { id: "b" }];
const changed = changeSavedLinkReminders(links, ["a"], day);
assert.equal(changed[0].readingStatus, "read");
assert.equal(changed[0].readingReminderDate, day);
assert.strictEqual(changed[1], links[1]);
assert.equal(links[0].readingReminderDate, "2026-01-01");
assert.equal(changeSavedLinkReminders(changed, ["a"], "")[0].readingReminderDate, undefined);
assert.throws(() => changeSavedLinkReminders(links, ["a"], "2026-02-30"));
const { validNote } = load("lib/workspaceValidation.ts");
assert(validNote({ id: "n", title: "Note", content: "Text", updatedAt: 1, archived: true }));
assert(!validNote({ id: "n", title: "Note", content: "Text", updatedAt: 1, archived: "yes" }));
console.log(
  "Passed: workload interval merging, all-day blocks, task effort, focus filtering/CSV, quiet-hour boundaries, account isolation, safe bulk reminder changes and archive validation.",
);

const { overviewQuickLinks } = load("lib/quickLinkVisibility.ts");
const shortcuts = [
  {
    id: "normal",
    title: "Calendar",
    url: "https://example.test/calendar",
    subtitle: "",
    available: true,
  },
  {
    id: "reviewed",
    title: "Article",
    url: "https://example.test/article",
    available: true,
    readLater: true,
    readingStatus: "read",
    pinned: true,
  },
  {
    id: "legacy",
    title: "Article",
    url: "https://example.test/legacy",
    available: true,
    readLater: true,
  },
  {
    id: "open",
    title: "Article",
    url: "https://example.test/open",
    available: true,
    readLater: true,
    readingStatus: "unread",
  },
];
assert.deepEqual(
  overviewQuickLinks(shortcuts, ["legacy"]).map((l) => l.id),
  ["normal"],
);
assert.equal(shortcuts.length, 4);
assert(
  !overviewQuickLinks([{ ...shortcuts[1], readingStatus: "unread" }]).some(
    (l) => l.id === "reviewed",
  ),
);
console.log(
  "Passed: Quick Links hides explicit/legacy reviewed items even when pinned, preserves ordinary shortcuts and source records, and shows reopened items.",
);
