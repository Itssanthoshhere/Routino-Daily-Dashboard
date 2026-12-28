const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  ts = require("typescript");
function load(file) {
  const m = { exports: {} };
  new Function(
    "module",
    "exports",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  )(m, m.exports);
  return m.exports;
}
(async () => {
  const { createSourceRefreshGate } = load("lib/sourceRefresh.ts");
  const gate = createSourceRefreshGate(1000, 1000);
  let release,
    seen,
    runs = 0;
  const first = gate.run(async (request) => {
    runs++;
    await new Promise((resolve) => {
      release = resolve;
    });
    seen = { ...request.flags };
  });
  await Promise.resolve();
  const joined = gate.run(
    async () => {
      runs++;
    },
    { notify: true, resetPages: true },
  );
  assert.equal(joined, first);
  release();
  await first;
  assert.equal(runs, 1);
  assert.equal(seen.notify, true);
  assert.equal(seen.resetPages, true);
  await gate.run(async () => {
    runs++;
  });
  assert.equal(runs, 1, "Background cooldown");
  await gate.run(
    async () => {
      runs++;
    },
    { notify: true },
  );
  assert.equal(runs, 2, "Manual refresh bypasses cooldown");
  let staleCurrent,
    aborted = false;
  gate.cancel();
  const stale = gate.run(async (request) => {
    await new Promise((resolve) =>
      request.signal.addEventListener(
        "abort",
        () => {
          aborted = true;
          resolve();
        },
        { once: true },
      ),
    );
    staleCurrent = request.isCurrent();
  });
  await Promise.resolve();
  await gate.run(
    async () => {
      runs++;
    },
    { force: true },
  );
  await stale;
  assert(aborted);
  assert.equal(staleCurrent, false, "Superseded reads cannot apply stale results");
  const timeout = createSourceRefreshGate(10, 0);
  await timeout.run(async (request) => {
    await new Promise((resolve) =>
      request.signal.addEventListener("abort", resolve, { once: true }),
    );
    assert(request.signal.aborted);
  });
  let recovered = false;
  await timeout.run(async () => {
    recovered = true;
  });
  assert(recovered);
  let clock = 0;
  const { createServerTiming } = load("lib/serverTiming.ts"),
    timing = createServerTiming(() => clock);
  await timing.measure("auth", async () => {
    clock += 12;
  });
  await timing.measure("database", async () => {
    clock += 34;
  });
  assert.equal(timing.header(), "auth;dur=12.0, database;dur=34.0, total;dur=46.0");
  console.log(
    "Passed: joined manual flags, cooldown, forced-read cancellation, timeout recovery, and request-local timing phases.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
