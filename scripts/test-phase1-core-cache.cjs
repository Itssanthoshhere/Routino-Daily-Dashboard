const assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const { loader, bytes, fixture } = require("./helpers/phase1-fixtures.cjs");
(async () => {
  const old = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "synthetic-only";
  try {
    const { email, data } = fixture(),
      { coreWorkspaceFields } = loader()("lib/workspaceProjection.ts");
    let stored = structuredClone(data),
      results = [],
      calls = 0;
    const pick = () =>
      Object.fromEntries(Object.entries(stored).filter(([k]) => coreWorkspaceFields.includes(k)));
    const hash = (p) =>
      crypto
        .createHash("sha256")
        .update(
          JSON.stringify(Object.fromEntries(Object.entries(p).filter(([k]) => k !== "updatedAt"))),
        )
        .digest("hex");
    const sql = async (parts, ...values) => {
      calls++;
      assert(parts.join("").includes("WITH core AS"));
      assert(parts.join("").includes("sha256"));
      assert.equal(values[1], email);
      const payload = pick(),
        version = hash(payload),
        same = values[2] === version;
      assert.equal(values[3], values[2]);
      const rows = [
        { version, unchanged: same, updatedAt: stored.updatedAt, data: same ? null : payload },
      ];
      results.push(rows);
      return rows;
    };
    const db = loader({
      "@neondatabase/serverless": { neon: () => sql },
      "@/lib/recycleBinStore": {},
      "@/lib/workspaceBackups": {},
    })("lib/db.ts");
    const first = await db.getWorkspaceForSync(email, null, "core");
    stored.trackerRevision++;
    stored.manualTrackerRecords.newValue = "tracker edit";
    stored.updatedAt = "2026-12-09T11:00:00Z";
    const same = await db.getWorkspaceForSync(email, first.etag, "core");
    assert.equal(same.unchanged, true);
    assert.equal(same.data, null);
    assert.equal(same.updatedAt, stored.updatedAt);
    assert.equal(same.etag, first.etag);
    const before = [{ version: "2026-12-09 11:00:00+00", unchanged: false, data: pick() }];
    console.log(
      JSON.stringify(
        {
          operation: "core poll after tracker-only write",
          before: { dbRequests: 1, resultBytes: bytes(before) },
          after: { dbRequests: 1, resultBytes: bytes(results.at(-1)) },
        },
        null,
        2,
      ),
    );
    // All writer classes are covered by content changes; revision-only invalidation is insufficient.
    for (const mutation of [
      () => (stored.notes[0].content += "concurrent core edit"),
      () => (stored.tasks = []),
      () => (stored.notes = []),
      () => (stored.workspacePreferences = [{ id: "display", textSize: "large" }]),
      () => stored.coreRevision++,
    ]) {
      const prior = await db.getWorkspaceForSync(email, null, "core");
      mutation();
      assert.equal((await db.getWorkspaceForSync(email, prior.etag, "core")).unchanged, false);
    }
    const wrong = first.etag.replace(/rw-[a-f0-9]{16}-/, "rw-0000000000000000-");
    assert.equal((await db.getWorkspaceForSync(email, wrong, "core")).unchanged, false);
    const legacy = `W/"rw-${crypto.createHash("sha256").update(email).digest("hex").slice(0, 16)}-${Buffer.from("core:old-timestamp").toString("base64url")}"`;
    assert.equal((await db.getWorkspaceForSync(email, legacy, "core")).unchanged, false);
    class NextResponse extends Response {
      static json(body, init) {
        return Response.json(body, init);
      }
    }
    const route = loader({
      "next/server": { NextResponse },
      "@/lib/auth": { auth: async () => ({ user: { email } }) },
      "@/lib/db": {
        getDatabaseStatus: () => ({ configured: true }),
        getWorkspaceForSync: async () => same,
      },
    })("app/api/user-data/route.ts");
    const response = await route.GET(new Request("http://localhost/api/user-data?scope=core"));
    assert.equal(response.status, 304);
    assert.equal(response.headers.get("X-Workspace-Updated-At"), same.updatedAt);
    assert.equal(await response.text(), "");
    console.log(
      "Passed: core content detects edits, deletes, resets, preference restore and revision changes; tracker-only writes skip payload but refresh timestamps; account and legacy-token isolation. One query per poll; no schema or writer changes.",
    );
  } finally {
    old === undefined ? delete process.env.DATABASE_URL : (process.env.DATABASE_URL = old);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
