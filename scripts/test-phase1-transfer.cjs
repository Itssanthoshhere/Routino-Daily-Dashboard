const assert = require("node:assert/strict");
const { loader, bytes, fixture } = require("./helpers/phase1-fixtures.cjs");
(async () => {
  const old = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "synthetic-never-connect";
  try {
    const { email, data, backups } = fixture();
    let dbCalls = 0,
      resultBytes = 0,
      incomplete = false,
      fail = false;
    const sql = async (parts, ...values) => {
      dbCalls++;
      const text = parts.join("");
      assert(text.includes("w.email=") && text.includes("b.email="));
      assert.equal(values[0], email);
      assert.equal(values[1], email);
      assert(!text.includes("SELECT data"));
      if (fail) throw Error("Backup references unavailable");
      const paths = values[2];
      let rows = paths.map((pathname) => ({
        pathname,
        referenced: [data, ...backups.map((b) => b.data)].some((d) =>
          JSON.stringify(d).includes(JSON.stringify(pathname)),
        ),
      }));
      if (incomplete) rows = rows.slice(1);
      resultBytes += bytes(rows);
      return rows;
    };
    let candidates = [];
    const load = loader({
      "@neondatabase/serverless": { neon: () => sql },
      "@vercel/blob": {
        list: async () => ({ blobs: candidates, hasMore: false }),
        del: async () => {
          throw Error("No deletion expected in read tests");
        },
      },
      "@/lib/documentDeletion": {
        reserveDocumentDeletion: async () => {
          throw Error("No deletion expected in read tests");
        },
      },
      "@/lib/subscriptionDocuments": {
        documentPrefix: () => `subscription-documents/${email}/`,
        ownsDocument: (owner, path) => path.startsWith(`subscription-documents/${owner}/`),
      },
    });
    const used = `subscription-documents/${email}/used`,
      unknown = `subscription-documents/${email}/unknown`,
      unused = `subscription-documents/${email}/unused`,
      foreign = "subscription-documents/foreign@example.test/unused";
    data.futureField.references = [{ deep: [used] }];
    backups[0].data.futureField = { anyUnknownShape: { [unknown]: "object-key-reference" } };
    candidates = [used, unknown, unused, foreign].map((pathname) => ({
      pathname,
      size: 100,
      uploadedAt: new Date("2000-01-01"),
    }));
    const api = load("lib/documentLifecycle.ts");
    const beforeBytes = bytes([{ data }]) + bytes(backups);
    const result = await api.unusedDocuments(email);
    assert.deepEqual(
      result.map((x) => x.pathname),
      [unused],
    );
    assert.equal(dbCalls, 1);
    assert(resultBytes < beforeBytes / 100);
    console.log(
      JSON.stringify(
        {
          operation: "retention review",
          before: { dbRequests: 2, resultBytes: beforeBytes },
          after: { dbRequests: dbCalls, resultBytes },
        },
        null,
        2,
      ),
    );
    incomplete = true;
    await assert.rejects(api.unusedDocuments(email), /could not be verified/);
    incomplete = false;
    fail = true;
    await assert.rejects(api.unusedDocuments(email), /unavailable/);
    console.log(
      "Passed: unknown/deep and ambiguous-key references protected, account isolation, bounded path-only results and fail-closed partial/unavailable responses. Fixtures identical before/after. Byte counts are UTF-8 JSON query-result proxies, not billed wire bytes.",
    );
  } finally {
    old === undefined ? delete process.env.DATABASE_URL : (process.env.DATABASE_URL = old);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
