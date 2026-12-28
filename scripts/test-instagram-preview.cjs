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
const { instagramPreview: parse } = loader()("lib/instagramPreview.ts");
assert.deepEqual(parse("https://www.instagram.com/reel/Example_123-/?igsh=private#fragment"), {
  postUrl: "https://www.instagram.com/reel/Example_123-/",
  embedUrl: "https://www.instagram.com/reel/Example_123-/embed/captioned/",
});
assert.equal(
  parse("http://m.instagram.com/p/example/").postUrl,
  "https://www.instagram.com/p/example/",
);
for (const value of [
  "javascript:alert(1)",
  "https://instagram.com.evil.test/p/a/",
  "https://evil.instagram.com/p/a/",
  "https://user:secret@instagram.com/p/a/",
  "https://instagram.com/stories/example/123/",
  "https://instagram.com/example/",
  "https://instagram.com/p/a/extra/",
  "https://instagram.com/p/%2f/",
  "https://youtu.be/example",
])
  assert.equal(parse(value), null, value);
console.log(
  "Passed: canonical opt-in post/reel URLs, removed tracking and host/protocol/path guards.",
);
