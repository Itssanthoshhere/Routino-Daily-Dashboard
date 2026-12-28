const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
function load(file) {
  const m = { exports: {} };
  new Function(
    "exports",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
  )(m.exports);
  return m.exports;
}
const { releaseTimeline, currentRelease, getReleaseHighlights } = load("lib/releaseNotes.ts"),
  { releaseDetailGroups, releaseDetailSentences, hasReleaseReadingGuide } =
    load("lib/releaseDetails.ts");
const original = JSON.stringify(releaseTimeline);
for (const milestone of releaseTimeline.filter((m) => m.details.length > 380)) {
  const groups = releaseDetailGroups(milestone);
  assert.ok(groups.length > 0);
  assert.equal(new Set(groups.map((g) => g.title)).size, groups.length);
  for (const group of groups) {
    assert.ok(group.items.length > 0);
    assert.equal(new Set(group.items).size, group.items.length);
    assert.ok(group.items.every((item) => item.length <= 180));
  }
  assert.equal(
    releaseDetailSentences(milestone.details).join(" "),
    milestone.details,
    "Full original history is retained",
  );
  assert.ok(hasReleaseReadingGuide(milestone.id));
}
assert.deepEqual(releaseDetailGroups({ id: "future", details: "One change. Another change." }), [
  { title: "What changed", items: ["One change.", "Another change."] },
]);
assert.equal(JSON.stringify(releaseTimeline), original);
const highlights = getReleaseHighlights(currentRelease.updates);
assert.equal(highlights.items.length, 6);
assert.notEqual(highlights.items[0].title, "Easier timeline reading");
console.log(
  "Passed: short grouped reading guides, unique list keys, preserved historical text, future-entry fallback and unchanged leading highlights.",
);
