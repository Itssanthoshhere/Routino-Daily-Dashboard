const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
function loader(stubs = {}) {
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
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          esModuleInterop: true,
        },
      }).outputText,
    )(
      (name) =>
        name in stubs
          ? stubs[name]
          : name.startsWith("@/")
            ? load(name.slice(2) + ".ts")
            : require(name),
      m,
      m.exports,
    );
    return m.exports;
  };
}
(async () => {
  const load = loader(),
    {
      validAwaySession: valid,
      awayDuration: duration,
      awaySnapshot: snapshot,
      formatAwayDuration: format,
    } = load("lib/timeAway.ts");
  const record = {
    id: "away:demo",
    kind: "away-session",
    departureAt: "2026-12-01T18:00:00.123Z",
    returnedAt: "2026-12-01T20:30:15.123Z",
    label: "Demo gym",
  };
  assert(valid(record));
  assert(!valid({ ...record, calendar: null }));
  assert(!valid({ ...record, calendar: "bad" }));
  assert.equal(duration(record), 9015000);
  assert.equal(format(duration(record)), "2h 30m 15s");
  assert(valid({ ...record, returnedAt: undefined }));
  assert(!valid({ ...record, returnedAt: "2026-12-01T17:00:00.000Z" }));
  assert(!valid({ ...record, label: "x".repeat(121) }));
  assert(!valid({ ...record, departureAt: "bad" }));
  assert(
    !valid({ ...record, calendar: { eventId: "abc", snapshot: "x", url: "javascript:alert(1)" } }),
  );
  const { validWorkspacePreference: pref } = load("lib/workspacePreferences.ts");
  assert(pref(record));
  assert(pref({ id: "display", textSize: "standard", reduceMotion: false, contrast: "standard" }));
  // Absolute timestamps preserve elapsed time over a DST transition.
  assert.equal(
    duration({
      ...record,
      departureAt: "2026-11-01T05:30:00.000Z",
      returnedAt: "2026-11-01T06:30:00.000Z",
    }),
    3600000,
  );
  let email = null,
    calls = [],
    existing = null;
  const remote = { workspacePreferences: [record] };
  const route = loader({
    "@/lib/auth": { auth: async () => ({ user: { email } }) },
    "@/lib/db": { getUserWorkspace: async () => remote },
    "@/lib/google": {
      googleFetch: async (url, init) => {
        calls.push({ url, init });
        if (init?.method === "POST") {
          const e = JSON.parse(init.body);
          existing = { ...e, htmlLink: "https://calendar.google.com/calendar/event?eid=demo" };
          return Response.json(existing);
        }
        return existing ? Response.json(existing) : Response.json({}, { status: 404 });
      },
    },
  })("app/api/calendar/away/route.ts");
  const request = (overrides = {}) =>
    new Request("https://routino.test/api/calendar/away", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        expectedAccount: "demo@example.test",
        confirm: true,
        id: record.id,
        snapshot: snapshot(record),
        ...overrides,
      }),
    });
  assert.equal((await route.POST(request())).status, 401);
  email = "demo@example.test";
  assert.equal((await route.POST(request({ confirm: false }))).status, 409);
  assert.equal((await route.POST(request({ expectedAccount: "other@example.test" }))).status, 409);
  assert.equal((await route.POST(request({ snapshot: "stale" }))).status, 409);
  assert.equal(calls.length, 0);
  const original = JSON.stringify(remote);
  assert.equal((await route.POST(request())).status, 200);
  assert.equal(calls.filter((c) => c.init?.method === "POST").length, 1);
  assert.match(existing.id, /^[a-v0-9]+$/);
  assert.equal(existing.start.dateTime, record.departureAt);
  assert.equal(existing.end.dateTime, record.returnedAt);
  assert.equal((await route.POST(request())).status, 200);
  assert.equal(calls.filter((c) => c.init?.method === "POST").length, 1);
  assert.equal(JSON.stringify(remote), original);
  remote.workspacePreferences = [{ ...record, returnedAt: undefined }];
  assert.equal((await route.POST(request())).status, 400);
  console.log(
    "Passed: outing validation, exact/overnight/DST duration, existing preference compatibility, account/confirmation/stale guards, exact calendar timestamps and idempotent retries without workspace writes.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
