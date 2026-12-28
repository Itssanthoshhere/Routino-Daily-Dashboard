const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
function loader() {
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
      (name) => (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
      m,
      m.exports,
    );
    return m.exports;
  };
}
const { searchQuickLinks, quickLinkLaunchPreview, quickLinkDestination } =
  loader()("lib/quickLinkLaunch.ts");
const make = (id, url, extra = {}) => ({
  id,
  title: id,
  subtitle: "Reference",
  url,
  available: true,
  iconName: "link",
  shortcutGroup: "Work",
  ...extra,
});
const links = [
  make("docs", "https://example.test/docs"),
  make("pinned", "https://example.test/pinned", { pinned: true }),
  make("duplicate", "https://example.test/docs"),
  make("hidden", "https://example.test/hidden", { available: false }),
  make("unsafe", "javascript:alert(1)"),
  make("secret", "https://user:password@example.test"),
  make("saved", "https://example.test/saved", { readLater: true }),
  make("other", "https://other.test", { shortcutGroup: "College" }),
];
const before = JSON.stringify(links);
assert.deepEqual(
  searchQuickLinks(links, "named:work", "EXAMPLE.TEST").map((l) => l.id),
  ["pinned", "docs", "duplicate", "hidden", "secret"],
);
assert.deepEqual(
  searchQuickLinks(links, "named:work", "pin").map((l) => l.id),
  ["pinned"],
);
assert.deepEqual(
  quickLinkLaunchPreview(links, "named:work").map((l) => l.id),
  ["docs", "pinned"],
);
assert.equal(quickLinkLaunchPreview(links, "all").length, 0);
assert.equal(
  quickLinkDestination(make("outlook", "https://outdated.example", { title: "Outlook" })),
  "https://outlook.cloud.microsoft/mail/",
);
assert.equal(JSON.stringify(links), before);
console.log(
  "Passed: literal shortcut-only search, pinned ordering, grouped launch deduplication and unsafe/unavailable exclusions.",
);
