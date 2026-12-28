const fs = require("node:fs"),
  assert = require("node:assert/strict"),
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
const { syncHistoryPage, historyEventsUrl, normalizeHistoryPage } = load("lib/calendarHistory.ts");
(async () => {
  let source = {
      calendarId: "one@example.test",
      name: "One",
      revision: 0,
      pageToken: null,
      syncToken: null,
      scanId: "scan",
      complete: false,
      lease: "owner",
    },
    rows = new Map(),
    requests = [],
    failCommit = false,
    reset = 0,
    failures = 0;
  const store = {
    catalog: async () => null,
    commitCatalog: async () => true,
    claim: async () => ({ ...source }),
    commit: async (s, p) => {
      if (failCommit) throw Error("Interrupted transaction");
      if (s.revision !== source.revision) return false;
      for (const e of p.items) e.status === "cancelled" ? rows.delete(e.id) : rows.set(e.id, e);
      source = {
        ...source,
        pageToken: p.nextPageToken || null,
        syncToken: p.nextPageToken ? s.syncToken : p.nextSyncToken,
        revision: source.revision + 1,
        complete: !p.nextPageToken,
      };
      return true;
    },
    reset: async () => {
      reset++;
      source = { ...source, syncToken: null, pageToken: null, complete: false, scanId: "rescan" };
    },
    fail: async () => {
      failures++;
    },
  };
  const event = (id, day) => ({
    id,
    summary: "Synthetic history event",
    start: { dateTime: day + "T10:00:00Z" },
    end: { dateTime: day + "T11:00:00Z" },
  });
  const responses = [
    { items: [event("old", "2019-02-03")], nextPageToken: "page-two" },
    { items: [event("future", "2027-06-01")], nextSyncToken: "sync-one" },
  ];
  const fetcher = async (url) => {
    requests.push(new URL(url));
    return Response.json(responses[source.pageToken ? 1 : 0]);
  };
  await syncHistoryPage(store, fetcher);
  assert.equal(source.pageToken, "page-two");
  assert.equal(source.complete, false);
  assert(rows.has("old"));
  assert(!requests[0].searchParams.has("timeMin"));
  assert(!requests[0].searchParams.has("timeMax"));
  assert(!requests[0].searchParams.has("orderBy"));
  failCommit = true;
  await assert.rejects(syncHistoryPage(store, fetcher), /Interrupted/);
  assert.equal(source.pageToken, "page-two");
  assert.equal(rows.size, 1);
  failCommit = false;
  await syncHistoryPage(store, fetcher);
  assert.equal(rows.size, 2);
  assert.equal(source.syncToken, "sync-one");
  assert.equal(source.complete, true);
  assert.equal(requests.at(-1).searchParams.get("pageToken"), "page-two");
  const deltaUrl = new URL(historyEventsUrl(source));
  assert.equal(deltaUrl.searchParams.get("syncToken"), "sync-one");
  assert.equal(deltaUrl.searchParams.get("showDeleted"), "true");
  await syncHistoryPage(store, async () =>
    Response.json({
      items: [
        { ...event("old", "2019-02-03"), summary: "Edited historical event" },
        { id: "future", status: "cancelled" },
      ],
      nextPageToken: "delta-two",
    }),
  );
  assert.equal(source.syncToken, "sync-one");
  assert.equal(source.pageToken, "delta-two");
  assert.equal(rows.get("old").summary, "Edited historical event");
  assert(!rows.has("future"));
  await syncHistoryPage(store, async () => Response.json({ items: [], nextSyncToken: "sync-two" }));
  assert.equal(source.syncToken, "sync-two");
  await syncHistoryPage(store, async () => new Response("", { status: 410 }));
  assert.equal(reset, 1);
  assert.equal(source.complete, false);
  assert(rows.has("old"), "Keep old archive visible but incomplete during rebuild");
  await assert.rejects(syncHistoryPage(store, async () => new Response("", { status: 503 })));
  assert.equal(source.pageToken, null);
  assert(failures >= 2);
  assert.throws(() => normalizeHistoryPage({ items: [] }), /Incomplete/);
  assert.deepEqual(normalizeHistoryPage({ nextSyncToken: "empty-done" }).items, []);
  assert.equal(
    normalizeHistoryPage({
      items: [event("birthday", "1975-07-31")].map((e) => ({ ...e, summary: "Birthday" })),
      nextSyncToken: "done",
    }).items[0].auditExcluded,
    true,
  );
  assert.equal(
    normalizeHistoryPage({
      items: [{ id: "all-day", start: { date: "1975-07-31" }, end: { date: "1975-08-01" } }],
      nextSyncToken: "done",
    }).items[0].auditExcluded,
    true,
  );
  assert.equal(
    normalizeHistoryPage({
      items: [event("x", "2020-01-01"), event("x", "2020-01-01")],
      nextSyncToken: "done",
    }).items.length,
    1,
  );
  console.log(
    "Passed: unbounded historical/upcoming URLs, page checkpoints, interrupted resume, deduplicated IDs, old edits/deletions, multipage delta tokens, expired-token rebuild and failure preservation.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
