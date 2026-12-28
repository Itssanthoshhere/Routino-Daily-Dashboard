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
const { noteSearchDocument, noteSearchMatches, noteSearchExcerpt, noteHighlightParts } =
  load("lib/noteSearch.ts");
const source = {
  id: "note",
  title: "Meeting reference",
  content:
    "Opening. " +
    "Earlier context. ".repeat(70) +
    "Budget [draft] approved on Friday. <script>alert(1)</script>",
  checklist: [{ id: "x", text: "Send the receipt", done: false }],
  updatedAt: 1,
};
const before = JSON.stringify(source);
const doc = noteSearchDocument(source, false);
assert(noteSearchMatches(doc, "BUDGET [draft]"));
assert(noteSearchMatches(doc, "receipt"));
assert(!noteSearchMatches(doc, "absent"));
const excerpt = noteSearchExcerpt(doc, "budget [draft]");
assert.equal(excerpt.kind, "Text match");
assert(excerpt.text.startsWith("…"));
assert(excerpt.text.includes("Budget [draft]"));
assert(excerpt.text.length < 220);
assert.equal(noteSearchExcerpt(doc, "receipt").kind, "Checklist match");
const parts = noteHighlightParts(excerpt.text, "budget [draft]");
assert.equal(parts.filter((x) => x.matched)[0].text, "Budget [draft]");
assert.equal(parts.map((x) => x.text).join(""), excerpt.text);
assert.deepEqual(
  noteHighlightParts("a+b and a+b", "a+b")
    .filter((x) => x.matched)
    .map((x) => x.text),
  ["a+b", "a+b"],
);
assert.equal(noteHighlightParts("Anything", ".*").filter((x) => x.matched).length, 0);
assert(noteSearchMatches(doc, "   "));
assert.equal(noteSearchExcerpt(doc, "  "), null);
const encrypted = {
  ...source,
  title: "Private title",
  content: "aes256:synthetic:envelope:payload",
  isEncrypted: true,
  checklist: [{ id: "secret", text: "legacy private checklist", done: false }],
};
const cached = {
  text: "Decrypted private passage #hidden",
  checklist: [{ text: "Sensitive action" }],
};
for (const note of [encrypted, { ...encrypted, isEncrypted: false }]) {
  assert.equal(noteSearchDocument(note, false, cached), null, "session lock wins over stale cache");
  assert.equal(noteSearchDocument(note, true), null, "session alone is insufficient");
  const unlocked = noteSearchDocument(note, true, cached);
  assert(noteSearchMatches(unlocked, "private passage"));
  assert(noteSearchMatches(unlocked, "Sensitive action"));
  assert(!noteSearchMatches(unlocked, "aes256"));
  assert(!noteSearchMatches(unlocked, "legacy private checklist"));
}
assert(!noteSearchMatches(null, "Private title"));
assert.equal(noteSearchExcerpt(null, "Private title"), null);
assert(noteSearchMatches(null, ""), "normal browsing keeps locked cards");
const { searchWorkspace } = load("lib/workspaceSearch.ts");
assert.deepEqual(
  searchWorkspace("Private title", [{ ...encrypted, isEncrypted: false }], [], []),
  [],
);
assert.deepEqual(searchWorkspace("aes256", [{ ...encrypted, isEncrypted: false }], [], []), []);
assert.equal(JSON.stringify(source), before);
console.log(
  "Passed: deep text/checklist matching, contextual excerpts, literal safe highlights, case handling, preserved content and locked/session/cache/envelope privacy guards.",
);
