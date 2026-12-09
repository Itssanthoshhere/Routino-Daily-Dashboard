const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
function loader(mocks = {}) {
  const cache = {};
  return function load(file) {
    if (cache[file]) return cache[file].exports;
    const module = { exports: {} };
    cache[file] = module;
    const output = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.React,
        esModuleInterop: true,
      },
    }).outputText;
    new Function("require", "module", "exports", output)(
      (name) =>
        mocks[name] ||
        (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
      module,
      module.exports,
    );
    return module.exports;
  };
}
const json = (body, options) => Response.json(body, options);
(async () => {
  const load = loader();
  const { mergeHabitRecords } = load("lib/habitMerge.ts");
  const first = {
    id: "a",
    name: "Read",
    streak: 2,
    completedDates: ["2026-12-01", "2026-12-02"],
  };
  const second = { ...first, id: "b", name: "Walk" };
  const before = JSON.stringify([first, second]);
  const stale = {
    ...first,
    name: "Read a chapter",
    streak: 1,
    completedDates: ["2026-12-02"],
  };
  const change = { replaceIds: ["a"], deletedIds: [] };
  assert.deepEqual(
    mergeHabitRecords([first, second], [stale], { change })[0].completedDates,
    first.completedDates,
  );
  assert.equal(
    mergeHabitRecords([first, second], [stale], { change })[0].name,
    stale.name,
  );
  assert.equal(
    mergeHabitRecords([first, second], [stale], { change }).length,
    2,
  );
  assert.deepEqual(
    mergeHabitRecords([first, second], [stale], {
      change,
      replaceHabitIds: ["a"],
    })[0].completedDates,
    stale.completedDates,
  );
  assert.deepEqual(
    mergeHabitRecords([first, second], [], {
      change: { replaceIds: [], deletedIds: ["a"] },
    }).map((h) => h.id),
    ["b"],
  );
  assert.deepEqual(
    mergeHabitRecords([first, second], [], { replaceAllHabits: true }),
    [],
  );
  assert.deepEqual(
    mergeHabitRecords([first, second], [stale], {
      change: { ...change, orderIds: ["b", "a"] },
    }).map((h) => h.id),
    ["b", "a"],
  );
  assert.equal(JSON.stringify([first, second]), before);

  const {queueWorkspacePatch}=load('lib/workspacePatch.ts');
  const deletedPatch={habits:[],deletedHabitIds:['a'],collectionChanges:{habits:{replaceIds:[],deletedIds:['a']}}};
  const restorePatch={habits:[first],replaceHabitIds:['a'],collectionChanges:{habits:{replaceIds:['a'],deletedIds:[]}}};
  const queuedRestore=queueWorkspacePatch(deletedPatch,restorePatch);
  assert.deepEqual(mergeHabitRecords([second],queuedRestore.habits,{...queuedRestore,change:queuedRestore.collectionChanges.habits}).map(h=>h.id),['b','a']);
  const queuedDelete=queueWorkspacePatch(restorePatch,deletedPatch);
  assert.deepEqual(mergeHabitRecords([first,second],queuedDelete.habits,{...queuedDelete,change:queuedDelete.collectionChanges.habits}).map(h=>h.id),['b']);

  let outage = false,
    saveFails = false,
    captured,
    calls = 0;
  const userRoute = loader({
    "next/server": { NextResponse: { json } },
    "@/lib/auth": {
      auth: async () => ({ user: { email: "owner@example.test" } }),
    },
    "@/lib/db": {
      getDatabaseStatus: () => ({configured: true}),
      getUserWorkspace: async () => {
        if (outage) throw Error("Synthetic storage outage");
        return { coreRevision: 2, habits: [first, second] };
      },
      saveUserWorkspace: async (_, data) => {
        calls++;
        captured = data;
        return { success: !saveFails, source: "mock" };
      },
    },
  })("app/api/user-data/route.ts");
  const base = {
    expectedAccount: "owner@example.test",
    expectedCoreRevision: 2,
  };
  const request = (body) => ({ json: async () => body });
  assert.equal(
    (
      await userRoute.POST({
        json: async () => {
          throw SyntaxError("invalid");
        },
      })
    ).status,
    400,
  );
  outage = true;
  assert.equal((await userRoute.POST(request(base))).status, 503);
  outage = false;
  saveFails = true;
  const failed = await userRoute.POST(request({...base, focusMinutes: 90}));
  assert.equal(failed.status, 503);
  assert(!("revision" in (await failed.json())));
  saveFails = false;
  const saved = await userRoute.POST(
    request({
      ...base,
      habits: [stale],
      collectionChanges: { habits: change },
    }),
  );
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).revision, 3);
  assert.deepEqual(captured.habits[0].completedDates, first.completedDates);
  await userRoute.POST(
    request({
      ...base,
      habits: [stale],
      replaceHabitIds: ["a"],
      collectionChanges: { habits: change },
    }),
  );
  assert.deepEqual(captured.habits[0].completedDates, stale.completedDates);
  assert.equal(
    (await userRoute.POST(request({ ...base, expectedCoreRevision: 1 })))
      .status,
    409,
  );

  const priorOwner = process.env.TRACKERS_OWNER_EMAIL;
  process.env.TRACKERS_OWNER_EMAIL = "owner@example.test";
  try {
    const sync = loader({
      "next/server": { NextResponse: { json } },
      "@/lib/auth": {
        auth: async () => ({ user: { email: "owner@example.test" } }),
      },
      "@/lib/trackersSync": {
        GOOGLE_SHEET_ID: "synthetic",
        syncSpreadsheetTrackers: async () => {
          throw Error("Synthetic tracker outage");
        },
      },
    })("app/api/trackers/sync/route.ts");
    const failure = await sync.GET(
      new Request("http://example.test/api/trackers/sync"),
    );
    assert.equal(failure.status, 500);
    assert(!("data" in (await failure.json())));
  } finally {
    if (priorOwner === undefined) delete process.env.TRACKERS_OWNER_EMAIL;
    else process.env.TRACKERS_OWNER_EMAIL = priorOwner;
  }

  const { googleSessionCookie } = load("lib/googleSessionCookie.ts");
  for (const name of [
    "__Secure-authjs.session-token.0",
    "__Secure-next-auth.session-token.12",
    "authjs.session-token.1",
    "next-auth.session-token",
  ])
    assert.equal(
      googleSessionCookie([{ name: "unrelated" }, { name }]).name,
      name.replace(/\.\d+$/, ""),
    );
  assert.equal(
    googleSessionCookie([{ name: "authjs.session-token.bad" }]),
    undefined,
  );
  let decoded;
  const google = loader({
    "next/headers": {
      cookies: async () => ({
        getAll: () => [
          { name: "__Secure-authjs.session-token.0", value: "part-one" },
          { name: "__Secure-authjs.session-token.1", value: "part-two" },
        ],
      }),
    },
    "next-auth/jwt": {
      getToken: async (options) => {
        decoded = options;
        return {
          googleAccessToken: "synthetic",
          googleExpiresAt: Date.now() / 1000 + 3600,
        };
      },
    },
  })("lib/google.ts");
  const originalFetch = global.fetch;
  try {
    global.fetch = async () => new Response("{}");
    await google.googleFetch("https://example.test");
    assert.equal(decoded.cookieName, "__Secure-authjs.session-token");
    assert.equal(decoded.secureCookie, true);
    assert(decoded.req.headers.cookie.includes(".1=part-two"));
  } finally {
    global.fetch = originalFetch;
  }

  const csv = load("lib/timeAudit.ts").generateAuditCSV([
    {
      title: "=1+1",
      start: new Date("2026-12-04T08:00:00Z"),
      end: new Date("2026-12-04T09:00:00Z"),
      durationMinutes: 60,
      isAllDay: false,
      category: { name: "+Formula" },
      calendarName: "@cmd",
    },
  ]);
  for (const literal of ["'=1+1", "'+Formula", "'@cmd"])
    assert(csv.includes(literal));
  assert(csv.includes('"60"'));
  const ReactDOM = require("react-dom/server");
  const links = loader()("lib/text-links.tsx");
  for (const url of [
    "javascript:alert(1)",
    "data:text/html,example",
    "file:///example",
  ])
    assert(
      !ReactDOM.renderToStaticMarkup(
        links.renderLinkedText("Task", url),
      ).includes("<a"),
    );
  assert(
    ReactDOM.renderToStaticMarkup(
      links.renderLinkedText("Task", "https://example.test"),
    ).includes('href="https://example.test"'),
  );

  const { retainRestoreRecycleBin } = load("lib/restoreRecycleBin.ts");
  const oldBin = [{ id: "shared", deletedAt: "old" }, { id: "older" }],
    newBin = [{ id: "shared", deletedAt: "new" }, { id: "newer" }];
  const bin = retainRestoreRecycleBin(newBin, oldBin);
  assert.equal(bin.length, 3);
  assert.equal(bin.find((e) => e.id === "shared").deletedAt, "new");
  assert.deepEqual(retainRestoreRecycleBin(undefined, oldBin), oldBin);
  let updateValues;
  const sql = async (strings, ...values) => {
    const text = strings.join("?");
    if (text.includes("SELECT id, data"))
      return [{ data: { tasks: [], recycleBin: oldBin } }];
    if (text.includes("SELECT data FROM"))
      return [{ data: { recycleBin: newBin } }];
    if (text.includes("WITH target AS")) {
      updateValues = values;
      return [{ data: {} }];
    }
    return [];
  };
  const previousDB = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "mock";
  try {
    const backups = loader({ "@neondatabase/serverless": { neon: () => sql } })(
      "lib/workspaceBackups.ts",
    );
    assert.equal(
      (
        await backups.restoreWorkspaceBackup(
          "owner@example.test",
          "snapshot",
          "version",
        )
      ).success,
      true,
    );
    const payload = updateValues.find(
      (value) => typeof value === "string" && value.startsWith('{"tasks"'),
    );
    assert.deepEqual(JSON.parse(payload).recycleBin, bin);
  } finally {
    if (previousDB === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDB;
  }

  let refreshCalls = 0,
    saves = 0,
    rejectSave = false;
  class RefreshError extends Error {
    constructor(needsReconnect) {
      super("synthetic");
      this.needsReconnect = needsReconnect;
    }
  }
  let refreshError;
  const outlook = loader({
    "@/lib/outlook": {
      OutlookTokenRefreshError: RefreshError,
      getOutlookClientId: () => "mock-client",
      getOutlookRedirectUri: () => "https://example.test/callback",
      refreshOutlookToken: async () => {
        refreshCalls++;
        if (refreshError) throw refreshError;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return {
          access_token: "fresh",
          refresh_token: "rotated",
          expires_in: 3600,
        };
      },
    },
    "@/lib/db": {
      saveOutlookAccount: async (_, record) => {
        saves++;
        if (rejectSave) throw Error("save failed");
        assert.equal(record.refreshToken, "rotated");
      },
    },
  })("lib/outlookAccess.ts");
  const account = {
    accessToken: "expired",
    refreshToken: "old",
    expiresAt: 1,
    email: "college@example.test",
    name: "Demo",
    connectedAt: "2026-01-01",
  };
  assert.deepEqual(
    await Promise.all(
      Array.from({ length: 12 }, () =>
        outlook.outlookAccessToken("owner@example.test", account),
      ),
    ),
    Array(12).fill("fresh"),
  );
  assert.equal(refreshCalls, 1);
  assert.equal(saves, 1);
  await outlook.outlookAccessToken("owner@example.test", account);
  assert.equal(refreshCalls, 1);
  await assert.rejects(
    outlook.outlookAccessToken("owner@example.test", {
      ...account,
      refreshToken: undefined,
    }),
    outlook.OutlookReconnectError,
  );
  rejectSave = true;
  await assert.rejects(
    outlook.outlookAccessToken("other@example.test", account),
    /save failed/,
  );
  rejectSave = false;
  await outlook.outlookAccessToken("other@example.test", account);
  assert.equal(saves, 3);
  refreshError = new RefreshError(true);
  await assert.rejects(
    outlook.outlookAccessToken("reconnect@example.test", account),
    outlook.OutlookReconnectError,
  );
  refreshError = new RefreshError(false);
  await assert.rejects(
    outlook.outlookAccessToken("temporary@example.test", account),
    (error) => !(error instanceof outlook.OutlookReconnectError),
  );
  for (const reconnect of [true, false]) {
    let expiredFetches = 0;
    const routeLoad = loader({
      "next/server": { NextResponse: { json } },
      "@/lib/auth": {
        auth: async () => ({ user: { email: "owner@example.test" } }),
      },
      "@/lib/db": { getOutlookAccount: async () => account },
      "@/lib/outlookAccess": {
        OutlookReconnectError: outlook.OutlookReconnectError,
        outlookAccessToken: async () => {
          throw reconnect
            ? new outlook.OutlookReconnectError("reconnect")
            : Error("temporary");
        },
      },
      "@/lib/outlook": {
        fetchOutlookMessages: async () => {
          expiredFetches++;
        },
        fetchOutlookEvents: async () => {
          expiredFetches++;
        },
        fetchOutlookRecentUnreadCount: async () => {
          expiredFetches++;
        },
      },
    });
    for (const file of [
      "app/api/outlook/data/route.ts",
      "app/api/mail/load-more/route.ts",
    ]) {
      const response = await routeLoad(file).GET(
        new Request(
          "http://example.test/api/mail/load-more?source=outlook&nextLink=https://graph.microsoft.com/next",
        ),
      );
      assert.equal(response.status, reconnect ? 401 : 503);
      assert.equal((await response.json()).needsReconnect, reconnect);
    }
    assert.equal(expiredFetches, 0);
  }
  console.log(
    "Passed: storage status/revisions, habit delta history and explicit unchecks, chunked cookies, CSV formulas, safe link protocols, restore bin retention and Outlook refresh concurrency/failure handling. All records and services mocked.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
