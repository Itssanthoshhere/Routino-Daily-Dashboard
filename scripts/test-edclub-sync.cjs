const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  ts = require("typescript"),
  cache = {};
function load(file) {
  if (cache[file]) return cache[file].exports;
  const module = { exports: {} };
  cache[file] = module;
  new Function(
    "require",
    "module",
    "exports",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  )(
    (name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
    module,
    module.exports,
  );
  return module.exports;
}
const collector = require("../extensions/edclub-sync/collector.js"),
  { readEdclubPacket, edclubPreview } = load("lib/edclubSync.ts"),
  { validHabit } = load("lib/workspaceValidation.ts");
const now = new Date("2026-12-07T12:00:00Z"),
  url = "https://www.edclub.com/student/stats?subjectId=4";
const text =
  "3h 23m Total time spent 99% Avg accuracy 32 wpm Avg speed Recent attempts December 7, 2026 6:35 AM Review: Keys 100% - 26 WPM December 6, 2026 2:00 PM Keys N/A December 5, 2026 4:00 PM Practice 95% - 41 WPM View more attempts Yearly overview December 4, 2026 99 WPM";
const packet = collector.parse(text, "Typing - Dvorak", url, now);
assert.deepEqual(packet.practiceDates, ["2026-12-05", "2026-12-07"]);
assert.deepEqual(packet.summary, { wpm: 32, accuracy: 99, durationSeconds: 12180 });
assert.deepEqual(readEdclubPacket(JSON.stringify(packet), now), packet);
assert.throws(() => collector.parse(text, "Overview", url, now), /Select Typing/);
assert.throws(() => collector.parse(text, "Reading", url, now), /Select Typing/);
assert.throws(
  () => collector.parse(text, "Typing", "https://edclub.com.evil.test/student/stats", now),
  /Open https/,
);
assert.throws(() => collector.parse("Loading…", "Typing", url, now), /No supported/);
assert.throws(
  () => collector.parse("42 wpm Avg speed 45 wpm Avg speed", "Typing", url, now),
  /Conflicting/,
);
assert.equal(
  collector.parse(
    "Total time spent: 2 hours, 5 minutes Avg speed 40 wpm Avg accuracy 97%",
    "Typing",
    url,
    now,
  ).summary.durationSeconds,
  7500,
);
assert.equal(
  collector.parse("40 wpm Avg speed Recent attempts December 7, 2026 Keys N/A", "Typing", url, now)
    .practiceDates.length,
  0,
);
const habit = {
  id: "typing",
  name: "Typing",
  streak: 1,
  completedDates: ["2026-12-05"],
  typingSessions: [{ id: "old", source: "keybr", date: "2026-12-05", wpm: 50 }],
  typingSourceSummaries: [
    {
      id: "edclub-typing",
      source: "edclub",
      scope: "Typing",
      observedAt: "2026-12-01T12:00:00Z",
      periodLabel: "Website view",
      wpm: 40,
    },
  ],
};
const before = JSON.stringify(habit),
  preview = edclubPreview(habit, packet, "2026-12-07");
assert.deepEqual(preview.addedDates, ["2026-12-07"]);
assert.equal(preview.habit.typingSourceSummaries.length, 2);
assert.deepEqual(preview.habit.typingSessions, habit.typingSessions);
assert.equal(JSON.stringify(habit), before);
assert(validHabit(preview.habit));
assert.equal(edclubPreview(preview.habit, packet, "2026-12-07").addedDates.length, 0);
assert.equal(edclubPreview(preview.habit, packet, "2026-12-07").unchanged, true);
assert.throws(
  () =>
    edclubPreview(
      {
        ...preview.habit,
        typingSourceSummaries: preview.habit.typingSourceSummaries.map((s) => ({
          ...s,
          observedAt: "2026-12-08T12:00:00Z",
        })),
      },
      packet,
      "2026-12-07",
    ),
  /newer/,
);
assert.throws(
  () => readEdclubPacket(JSON.stringify({ ...packet, summary: { accuracy: 101 } }), now),
  /Invalid/,
);
assert.throws(
  () => readEdclubPacket(JSON.stringify({ ...packet, sourceUrl: "https://example.com" }), now),
  /Unsupported/,
);
assert.throws(
  () => readEdclubPacket(JSON.stringify({ ...packet, observedAt: "2027-01-01T00:00:00Z" }), now),
  /Invalid/,
);
assert.throws(
  () => edclubPreview(habit, { ...packet, practiceDates: ["2026-12-08"] }, "2026-12-07"),
  /future/,
);
assert.throws(() => edclubPreview({ ...habit, archived: true }, packet, "2026-12-07"), /active/);
const manifest = JSON.parse(fs.readFileSync("extensions/edclub-sync/manifest.json"));
assert.deepEqual(manifest.permissions, ["activeTab", "scripting"]);
for (const field of ["host_permissions", "background", "content_scripts", "externally_connectable"])
  assert.equal(manifest[field], undefined);
console.log(
  "Passed: click-only permissions, selected typing layouts, summary units, ambiguous/future data rejection, WPM-evidenced dates, duplicate-safe merging and preserved history.",
);
