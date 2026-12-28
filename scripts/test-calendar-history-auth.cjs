const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  ts = require("typescript");
function loader(mocks = {}) {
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
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      }).outputText,
    )(
      (name) =>
        mocks[name] || (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
      m,
      m.exports,
    );
    return m.exports;
  };
}
(async () => {
  const oldSecret = process.env.CALENDAR_HISTORY_KEY;
  process.env.CALENDAR_HISTORY_KEY = "synthetic-calendar-test-key-not-for-production";
  try {
    const { sealHistoryCredential, openHistoryCredential } = loader()(
      "lib/calendarHistoryCredentials.ts",
    );
    const cipher = sealHistoryCredential("owner@example.test", "fictional-refresh-secret");
    assert(!cipher.includes("fictional"));
    assert.equal(openHistoryCredential("owner@example.test", cipher), "fictional-refresh-secret");
    assert.throws(() => openHistoryCredential("other@example.test", cipher));
    assert.throws(() =>
      openHistoryCredential("owner@example.test", cipher.slice(0, -8) + "AAAAAAAA"),
    );
    let email = null,
      enrollments = 0,
      pages = 0,
      schema = 0,
      hasCredential = true;
    const route = loader({
      "@/lib/auth": { auth: async () => (email ? { user: { email } } : null) },
      "@/lib/google": {
        googleHistoryRefreshToken: async (account) => {
          assert.equal(account, email);
          return "fictional-refresh-secret";
        },
        googleFetch: async () => {
          throw Error("Unexpected provider call");
        },
      },
      "@/lib/calendarHistory": {
        syncHistoryPage: async () => {
          pages++;
          return { worked: false, kind: "idle" };
        },
      },
      "@/lib/calendarHistoryCredentials": { sealHistoryCredential },
      "@/lib/calendarHistoryStore": {
        calendarHistoryVersion: async (account) => {
          assert.equal(account, email);
          return "mock-version";
        },
        calendarHistoryPage: async (account) => {
          assert.equal(account, email);
          return { enrolled: true, events: [], coverage: { complete: false } };
        },
        setupCalendarHistory: async () => schema++,
        enrollCalendarHistory: async (account, value) => {
          assert.equal(account, email);
          assert.equal(openHistoryCredential(account, value), "fictional-refresh-secret");
          enrollments++;
        },
        calendarHistoryStore: () => ({}),
        historyCredential: async () => (hasCredential ? "encrypted" : undefined),
      },
    })("app/api/calendar/history/route.ts");
    const post = (body, origin = "http://localhost") =>
      new Request("http://localhost/api/calendar/history", {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: origin },
        body: JSON.stringify(body),
      });
    assert.equal(
      (await route.GET(new Request("http://localhost/api/calendar/history"))).status,
      401,
    );
    assert.equal((await route.POST(post({ action: "start" }))).status, 401);
    assert.equal(enrollments, 0);
    email = "owner@example.test";
    assert.equal(
      (await route.POST(post({ action: "start" }, "https://foreign.invalid"))).status,
      403,
    );
    assert.equal((await route.POST(post({ action: "invalid" }))).status, 400);
    let response = await route.POST(post({ action: "start", email: "victim@example.test" }));
    assert.equal(response.status, 200);
    assert.equal(schema, 1);
    assert.equal(enrollments, 1);
    assert.equal(pages, 1);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    assert(!(await response.text()).includes("fictional-refresh-secret"));
    response = await route.GET(
      new Request("http://localhost/api/calendar/history?email=victim@example.test"),
    );
    assert.equal(response.status, 200);
    response = await route.GET(
      new Request("http://localhost/api/calendar/history?knownVersion=mock-version"),
    );
    assert.equal((await response.json()).unchanged, true);
    response = await route.POST(post({ action: "continue", knownVersion: "mock-version" }));
    assert.equal((await response.json()).unchanged, true);
    hasCredential = false;
    assert.equal((await route.POST(post({ action: "continue" }))).status, 409);
    const oldCron = process.env.CRON_SECRET;
    process.env.CRON_SECRET = "synthetic-cron-key";
    try {
      let called = 0;
      const cron = loader({
        "@/lib/calendarHistoryStore": {
          historyAccounts: async () => {
            called++;
            return [];
          },
          calendarHistoryStore: () => ({}),
        },
        "@/lib/calendarHistoryCredentials": {},
        "@/lib/calendarHistory": {},
      })("app/api/cron/calendar-history/route.ts");
      assert.equal(
        (await cron.GET(new Request("http://localhost/api/cron/calendar-history"))).status,
        401,
      );
      assert.equal(called, 0);
      assert.equal(
        (
          await cron.GET(
            new Request("http://localhost/api/cron/calendar-history", {
              headers: { Authorization: "Bearer synthetic-cron-key" },
            }),
          )
        ).status,
        200,
      );
    } finally {
      oldCron === undefined ? delete process.env.CRON_SECRET : (process.env.CRON_SECRET = oldCron);
    }
    console.log(
      "Passed: authenticated account scope, foreign-origin rejection, encrypted credentials, cross-account/tamper rejection, no browser token exposure, explicit enrollment and protected scheduled sync.",
    );
  } finally {
    oldSecret === undefined
      ? delete process.env.CALENDAR_HISTORY_KEY
      : (process.env.CALENDAR_HISTORY_KEY = oldSecret);
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
