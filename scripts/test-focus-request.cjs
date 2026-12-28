const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
function load() {
  const m = { exports: {} };
  new Function(
    "require",
    "module",
    "exports",
    ts.transpileModule(fs.readFileSync("lib/focusRequest.ts", "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  )(require, m, m.exports);
  return m.exports.postFocusCalendarEvent;
}
(async () => {
  const original = global.fetch,
    storage = global.sessionStorage;
  const store = new Map();
  global.sessionStorage = {
    getItem: (key) => store.get(key),
    setItem: (key, value) => store.set(key, value),
    removeItem: (key) => store.delete(key),
  };
  let calls = [],
    fail = true;
  global.fetch = async (url, init) => {
    calls.push(JSON.parse(init.body));
    if (fail) throw Error("response lost");
    return Response.json({ event: { id: "saved" } });
  };
  try {
    const post = load();
    await assert.rejects(post("a@example.invalid", "task:one", { title: "Example" }));
    const first = calls[0].idempotencyKey;
    // Reloading the helper still uses the persisted failed attempt.
    const reloaded = load();
    fail = false;
    await reloaded("a@example.invalid", "task:one", { title: "Example" });
    assert.equal(calls[1].idempotencyKey, first);
    assert.equal(store.size, 0);
    await reloaded("a@example.invalid", "task:one", { title: "Example" });
    assert.notEqual(
      calls[2].idempotencyKey,
      first,
      "New intentional booking after deletion is not tied to a tombstoned Google ID",
    );
    const before = calls.length;
    await Promise.all([
      reloaded("a@example.invalid", "concurrent", {}),
      reloaded("a@example.invalid", "concurrent", {}),
    ]);
    assert.equal(calls.length, before + 1);
    fail = true;
    await assert.rejects(reloaded("a@example.invalid", "same-intent", {}));
    const a = calls.at(-1).idempotencyKey;
    await assert.rejects(reloaded("b@example.invalid", "same-intent", {}));
    assert.notEqual(calls.at(-1).idempotencyKey, a);
    console.log(
      "Passed: retry IDs survive reload, new actions get fresh IDs, concurrent clicks coalesce and accounts stay separate.",
    );
  } finally {
    global.fetch = original;
    if (storage === undefined) delete global.sessionStorage;
    else global.sessionStorage = storage;
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
