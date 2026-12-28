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
const {
  validNoteReferences,
  meetingReferenceId,
  relatedNotes,
  noteTemplate,
  readingStatus,
  readingTags,
  isReadingLink,
} = load("lib/noteOrganization.ts");
const { workspaceValidationError: validate } = load("lib/workspaceValidation.ts");
const reference = { kind: "task", id: "t1", label: "Existing task" };
assert(validNoteReferences([reference]));
for (const list of [
  [reference, reference],
  [{ ...reference, kind: "url" }],
  [{ ...reference, id: "" }],
  [{ ...reference, label: "" }],
])
  assert(!validNoteReferences(list));
const note = {
  id: "n",
  title: "Existing note",
  content: "Keep my content",
  updatedAt: 1,
  references: [reference],
};
const snapshot = JSON.stringify(note);
assert.equal(relatedNotes([note], "task", "t1").length, 1);
assert.equal(relatedNotes([{ ...note, isEncrypted: true }], "task", "t1").length, 0);
assert.equal(relatedNotes([{ ...note, content: "aes256:secret" }], "task", "t1").length, 0);
assert.equal(
  relatedNotes(
    [{ ...note, references: [], meetingEventId: "legacy" }],
    "meeting",
    "calendar-aware",
    "legacy",
  ).length,
  1,
);
assert.equal(relatedNotes([note], "asset", "t1").length, 0);
assert.equal(JSON.stringify(note), snapshot);
assert.notEqual(
  meetingReferenceId({ id: "event", calendarId: "one" }),
  meetingReferenceId({ id: "event", calendarId: "two" }),
);
let id = 0;
const first = noteTemplate("meeting", "2026-11-19", () => String(++id));
const second = noteTemplate("meeting", "2026-11-19", () => String(++id));
assert.notEqual(first.checklist[0].id, second.checklist[0].id);
first.checklist[0].done = true;
assert.equal(second.checklist[0].done, false);
assert.match(noteTemplate("journal", "2026-11-19", () => String(++id)).title, /2026-11-19/);
assert.match(noteTemplate("project", "2026-11-19", () => String(++id)).content, /Milestones/);
assert.equal(JSON.stringify(note), snapshot);
const link = {
  id: "l",
  title: "Article",
  subtitle: "Saved",
  url: "https://example.test/article",
  available: true,
  iconName: "link",
};
assert.equal(readingStatus(link), "unread");
assert.equal(readingStatus({ ...link, read: true }), "read");
assert.equal(readingStatus({ ...link, read: true, readingStatus: "reading" }), "reading");
assert.equal(readingStatus(link, true), "read");
assert(isReadingLink({ ...link, readLater: true }));
assert(isReadingLink({ ...link, readingFavourite: true }));
assert.deepEqual(readingTags("#React, react, docs, தமிழ், invalid!"), ["react", "docs", "தமிழ்"]);
assert.equal(
  validate({
    quickLinks: [
      {
        ...link,
        readingTags: ["react"],
        readingStatus: "reading",
        readingFavourite: true,
        readLater: true,
      },
    ],
  }),
  null,
);
assert.match(validate({ quickLinks: [{ ...link, readingStatus: "bad" }] }), /Invalid quickLinks/);
assert.match(
  validate({ quickLinks: [{ ...link, readingTags: ["react", "react"] }] }),
  /Invalid quickLinks/,
);
assert.equal(validate({ notes: [note] }), null);
assert.match(
  validate({ notes: [{ ...note, references: [{ ...reference, kind: "bad" }] }] }),
  /Invalid notes/,
);
console.log(
  "Passed: fresh reusable template checklists, dated journals, reference validation, calendar-aware identity, encrypted-note exclusion, legacy meeting backlinks, Read Later status compatibility, normalized tags, field validation and source preservation.",
);
