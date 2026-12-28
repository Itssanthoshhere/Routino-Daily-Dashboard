const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const epoch = "12345678-1234-1234-1234-123456789abc";
const token = (revision) =>
  Buffer.from(JSON.stringify([epoch, String(revision)])).toString("base64url");
const oldUrl = process.env.DATABASE_URL;
process.env.DATABASE_URL = "mock-only";
function load(sql) {
  const mod = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync("lib/calendarHistoryDelta.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  new Function("require", "module", "exports", source)(
    (name) => {
      if (name === "@neondatabase/serverless") return { neon: () => sql };
      if (name === "@/lib/timeAuditExclusions")
        return { AUDIT_CALENDAR_EXCLUSIONS: [], AUDIT_TITLE_EXCLUSIONS: [] };
      return require(name);
    },
    mod,
    mod.exports,
  );
  return mod.exports;
}
(async () => {
  try {
    let revision = "3",
      rows = [
        {
          revision: "1",
          kind: "event",
          calendar_id: "cal",
          event_id: "a",
          payload: { summary: "Edited" },
          name: "Calendar",
        },
        {
          revision: "2",
          kind: "event",
          calendar_id: "cal",
          event_id: "b",
          payload: null,
          name: "Calendar",
        },
        {
          revision: "3",
          kind: "event",
          calendar_id: "cal",
          event_id: "c",
          payload: { summary: "New" },
          name: "Calendar",
        },
      ];
    const queries = [];
    const sql = async (parts, ...values) => {
      const q = parts.join(" ");
      queries.push({ q, values });
      if (q.includes("to_regclass")) return [{ accounts: "accounts", state: "state" }];
      if (q.includes("SELECT epoch::text")) return [{ epoch, revision }];
      if (q.includes("WITH changes AS")) return rows;
      if (q.includes("SELECT catalog_complete")) return [{ catalog_complete: true }];
      if (q.includes("SELECT name,calendar_id")) return [{ name: "Calendar", complete: true }];
      if (q.includes("count(*)")) return [{ count: 2, earliest: null, latest: null }];
      throw Error("Unexpected query: " + q);
    };
    const delta = load(sql);
    assert.deepEqual(await delta.calendarHistoryChanges("a", "invalid"), { reset: true });
    const result = await delta.calendarHistoryChanges("a", token(0));
    assert.equal(result.reset, false);
    assert.equal(result.checkpoint, token(3));
    assert.equal(result.changes[0].event.id, "history:cal:a");
    assert.equal(result.changes[1].event, null);
    assert.equal(result.changes[2].event.summary, "New");
    assert(queries.filter((x) => x.q.includes("WITH changes AS"))[0].values.includes("a"));
    rows = [{ revision: "1", kind: "reset" }];
    assert.equal((await delta.calendarHistoryChanges("a", token(0))).reset, true);
    rows = [{ revision: "2", kind: "event" }];
    assert.equal((await delta.calendarHistoryChanges("a", token(0))).reset, true);
    revision = "100001";
    assert.equal((await delta.calendarHistoryChanges("a", token(0))).reset, true);
    revision = "3";
    rows = [];
    const unchanged = await delta.calendarHistoryChanges("a", token(3));
    assert.deepEqual(unchanged.changes, []);
    assert.equal(unchanged.checkpoint, token(3));
    assert.equal(
      (
        await delta.calendarHistoryChanges(
          "a",
          Buffer.from(JSON.stringify(["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa", "3"])).toString(
            "base64url",
          ),
        )
      ).reset,
      true,
    );
    console.log(
      "Calendar delta replay, tombstones, reset, expired and isolated checkpoints passed.",
    );
  } finally {
    if (oldUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = oldUrl;
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
