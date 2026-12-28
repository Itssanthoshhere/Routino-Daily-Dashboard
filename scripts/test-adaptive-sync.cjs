const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const mod = { exports: {} };
const source = ts.transpileModule(fs.readFileSync("lib/adaptiveSync.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
new Function("module", "exports", source)(mod, mod.exports);
const { syncPollDelay, startAdaptiveSync } = mod.exports;
assert.equal(syncPollDelay(1000, 1000), 30000);
assert.equal(syncPollDelay(1000, 120999), 30000);
assert.equal(syncPollDelay(1000, 121000), 120000);
assert.equal(syncPollDelay(1000, 600999), 120000);
assert.equal(syncPollDelay(1000, 601000), 300000);
assert.equal(syncPollDelay(2000, 1000), 30000);
console.log("Adaptive sync activity thresholds passed.");

(async () => {
  const oldWindow = global.window,
    oldDocument = global.document;
  const oldNavigator = Object.getOwnPropertyDescriptor(global, "navigator");
  const oldNow = Date.now;
  let now = 1000000,
    id = 0;
  const timers = new Map(),
    checks = [];
  const win = new EventTarget(),
    doc = new EventTarget();
  doc.visibilityState = "visible";
  win.setTimeout = (fn, delay) => {
    const key = ++id;
    timers.set(key, { at: now + delay, fn });
    return key;
  };
  win.clearTimeout = (key) => timers.delete(key);
  global.window = win;
  global.document = doc;
  Object.defineProperty(global, "navigator", { value: {}, configurable: true });
  Date.now = () => now;
  const advance = async (duration) => {
    const end = now + duration;
    while (true) {
      const next = [...timers].sort((a, b) => a[1].at - b[1].at)[0];
      if (!next || next[1].at > end) break;
      timers.delete(next[0]);
      now = next[1].at;
      next[1].fn();
      for (let i = 0; i < 5; i++) await Promise.resolve();
    }
    now = end;
  };
  try {
    const sync = startAdaptiveSync({
      account: "demo",
      scope: "core",
      check: () => {
        checks.push(now);
      },
      receive: () => {},
    });
    for (let i = 0; i < 5; i++) await Promise.resolve();
    await advance(900000);
    assert.deepEqual(
      checks.map((t) => t - 1000000),
      [0, 30000, 60000, 90000, 120000, 240000, 360000, 480000, 600000, 900000],
    );
    doc.visibilityState = "hidden";
    doc.dispatchEvent(new Event("visibilitychange"));
    await advance(600000);
    assert.equal(checks.length, 10);
    doc.visibilityState = "visible";
    doc.dispatchEvent(new Event("visibilitychange"));
    assert.equal(checks.length, 11);
    sync.stop();
    await advance(600000);
    assert.equal(checks.length, 11);
    console.log("Adaptive polling, hidden-tab pause, return and cleanup passed.");
  } finally {
    Date.now = oldNow;
    global.window = oldWindow;
    global.document = oldDocument;
    if (oldNavigator) Object.defineProperty(global, "navigator", oldNavigator);
    else delete global.navigator;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
