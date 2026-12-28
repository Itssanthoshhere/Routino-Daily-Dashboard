const assert = require("node:assert/strict");
const { loader } = require("./helpers/phase1-fixtures.cjs");
(async () => {
  const { hasWorkspaceMutation, queueWorkspacePatch } = loader()("lib/workspacePatch.ts");
  for (const patch of [
    {},
    { expectedCoreRevision: 4 },
    { expectedAccount: "owner@example.test", expectedCoreRevision: 4 },
  ])
    assert.equal(hasWorkspaceMutation(patch), false);
  for (const patch of [
    { tasks: [] },
    { notes: [] },
    { habits: [] },
    { replaceAllHabits: true },
    { deletedTaskIds: ["t"] },
    { collectionChanges: { notes: { replaceIds: [], deletedIds: ["n"] } } },
    { unknownFutureIntent: true },
    { soundEnabled: false },
    { focusMinutes: 90 },
  ])
    assert.equal(hasWorkspaceMutation(patch), true);
  const pending = { tasks: [], replaceTaskIds: [], deletedTaskIds: ["t"], expectedCoreRevision: 4 };
  assert.deepEqual(queueWorkspacePatch(pending, {}), pending);
  assert(hasWorkspaceMutation(queueWorkspacePatch(pending, {})));
  class NextResponse extends Response {
    static json(body, init) {
      return Response.json(body, init);
    }
  }
  const email = "owner@example.test";
  let revision = 4,
    account = email,
    reads = 0,
    writes = 0,
    fail = false,
    configured = true;
  const db = {
    getDatabaseStatus: () => ({ configured }),
    getUserWorkspace: async (owner, fields) => {
      reads++;
      assert.equal(owner, email);
      assert.deepEqual(fields, ["coreRevision", "updatedAt"]);
      if (fail) throw Error("quota exceeded");
      return { coreRevision: revision, updatedAt: "2026-12-09T10:00:00Z" };
    },
    saveUserWorkspace: async () => {
      writes++;
      throw Error("Empty requests must never write");
    },
  };
  const route = loader({
    "next/server": { NextResponse },
    "@/lib/auth": { auth: async () => ({ user: { email: account } }) },
    "@/lib/db": db,
  })("app/api/user-data/route.ts");
  const request = (body) =>
      new Request("http://localhost/api/user-data", { method: "POST", body: JSON.stringify(body) }),
    body = { expectedAccount: email, expectedCoreRevision: 4 };
  let response = await route.POST(request(body));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    success: true,
    noChange: true,
    revision: 4,
    savedAt: "2026-12-09T10:00:00Z",
    dbStatus: { configured: true },
  });
  assert.equal(reads, 1);
  assert.equal(writes, 0);
  revision++;
  assert.equal((await route.POST(request(body))).status, 409);
  revision = 4;
  assert.equal(
    (await route.POST(request({ ...body, expectedAccount: "foreign@example.test" }))).status,
    409,
  );
  assert.equal(reads, 2);
  account = null;
  assert.equal((await route.POST(request(body))).status, 401);
  account = email;
  configured = false;
  assert.equal((await route.POST(request(body))).status, 503);
  configured = true;
  fail = true;
  const log = console.error;
  try {
    console.error = () => {};
    response = await route.POST(request(body));
  } finally {
    console.error = log;
  }
  assert.equal(response.status, 503);
  assert.equal(writes, 0);
  console.log(
    "Passed: metadata-only requests skip backup/write/revision changes; no fabricated save time; account, stale revision, unconfigured storage and quota guards; empty arrays, deletions, resets, unknown intent and queued work are preserved.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
