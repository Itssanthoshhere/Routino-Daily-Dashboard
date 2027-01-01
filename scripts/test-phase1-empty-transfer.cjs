const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  { createHash } = require("node:crypto");
const { loader, bytes, fixture } = require("./helpers/phase1-fixtures.cjs");
(async () => {
  const baseline = fs.readFileSync(
    path.join(__dirname, "fixtures/phase1-baseline-user-data-route.ts.fixture"),
    "utf8",
  );
  assert.equal(
    createHash("sha256").update(baseline).digest("hex"),
    "e35f85a8c6137ed5d2d5b43cdf7d94e6ef582f73336b115141b388a1be237ffe",
    "Historical measurement fixture must remain byte-for-byte identical to 850d1e4.",
  );
  const { email, data } = fixture();
  const old = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "synthetic-only";
  try {
    async function measure(source) {
      let calls = 0,
        resultBytes = 0,
        backups = 0;
      const sql = async (parts, ...values) => {
        calls++;
        const text = parts.join("");
        let rows = [];
        if (text.includes("SELECT (SELECT"))
          rows = [
            {
              data: Object.fromEntries(Object.entries(data).filter(([k]) => values[0].includes(k))),
            },
          ];
        else if (text.includes("UPDATE")) rows = [{ email }];
        else assert(text.includes("CREATE TABLE") || text.includes("INSERT INTO"));
        resultBytes += bytes(rows);
        return rows;
      };
      class NextResponse extends Response {
        static json(body, init) {
          return Response.json(body, init);
        }
      }
      const load = loader(
        {
          "next/server": { NextResponse },
          "@/lib/auth": { auth: async () => ({ user: { email } }) },
          "@neondatabase/serverless": { neon: () => sql },
          "@/lib/recycleBinStore": { ensureRecycleBin: async () => {} },
          "@/lib/workspaceBackups": {
            backupWorkspace: async () => {
              backups++;
            },
          },
        },
        source ? { "app/api/user-data/route.ts": source } : {},
      );
      const response = await load("app/api/user-data/route.ts").POST(
        new Request("http://localhost/api/user-data", {
          method: "POST",
          body: JSON.stringify({ expectedAccount: email, expectedCoreRevision: 4 }),
        }),
      );
      assert.equal(response.status, 200);
      return { dbRequests: calls, resultBytes, backupPreparations: backups };
    }
    const before = await measure(baseline),
      after = await measure();
    assert.deepEqual(before, { dbRequests: 4, resultBytes: 150, backupPreparations: 1 });
    assert.deepEqual(after, { dbRequests: 2, resultBytes: 66, backupPreparations: 0 });
    console.log(
      JSON.stringify(
        {
          operation: "direct empty POST with identical synthetic workspace",
          before,
          after,
          clientBypass: { dbRequests: 0, resultBytes: 0 },
        },
        null,
        2,
      ),
    );
    console.log(
      "Counts exclude mocked backup/recycle installation queries in both versions; baseline is executed from immutable 850d1e4 source. Result bytes are serialized mocked PostgreSQL result arrays, not wire billing.",
    );
  } finally {
    old === undefined ? delete process.env.DATABASE_URL : (process.env.DATABASE_URL = old);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
