const assert = require("node:assert/strict");
const { loader, bytes, fixture } = require("./helpers/phase1-fixtures.cjs");
(async () => {
  const { email, data } = fixture();
  const core = loader(),
    { documentWorkspaceFields, healthWorkspaceFields } = core("lib/workspaceProjection.ts"),
    { workspaceHealth } = core("lib/dataHealth.ts"),
    { documentInventory } = core("lib/documentInventory.ts");
  const pick = (fields) =>
    Object.fromEntries(Object.entries(data).filter(([k]) => fields.includes(k)));
  const allInventory = documentInventory(data),
    projectedInventory = documentInventory(pick(documentWorkspaceFields));
  assert.deepEqual(projectedInventory, allInventory);
  assert.deepEqual(workspaceHealth(pick(healthWorkspaceFields)), workspaceHealth(data));
  assert.equal(allInventory.files.length, 6);
  assert.deepEqual(allInventory.files.map((f) => f.document.id).sort(), [
    "asset",
    "claim",
    "external",
    "service",
    "shared",
    "task",
  ]);
  assert.equal(allInventory.files.find((f) => f.document.id === "shared").contexts.length, 2);
  class NextResponse extends Response {
    static json(body, init) {
      return Response.json(body, init);
    }
  }
  let account = email,
    reads = [],
    fieldsSeen = [],
    bundles = 0;
  const load = loader({
    "next/server": { NextResponse },
    "@/lib/auth": { auth: async () => ({ user: { email: account } }) },
    "@/lib/db": {
      getUserWorkspace: async (owner, fields) => {
        assert.equal(owner, email);
        assert.deepEqual(
          fields,
          fields.includes("notes") ? healthWorkspaceFields : documentWorkspaceFields,
        );
        fieldsSeen.push(fields);
        const rows = [{ data: pick(fields) }];
        reads.push(bytes(rows));
        return rows[0].data;
      },
    },
    "@vercel/blob": { head: async () => ({}) },
    "@/lib/subscriptionDocuments": { ownsDocument: () => true },
    "@/lib/attachmentBackups": { readAttachmentBackup: async () => null },
    "@/lib/externalBackups": { externalBackupConfigured: () => false },
    "@/lib/documentBundle": {
      createDocumentBundle: async (owner, files) => {
        assert.equal(owner, email);
        assert.deepEqual(files, allInventory.files.slice(0, 2));
        bundles++;
        return { bytes: Buffer.from("synthetic-bundle"), included: 2, warnings: 0 };
      },
    },
  });
  const coverage = load("app/api/document-coverage/route.ts");
  let response = await coverage.GET(new Request("http://localhost/api/document-coverage"));
  assert.equal(response.status, 200);
  let body = await response.json();
  assert.equal(body.total, 6);
  assert.equal(body.inventoryId, allInventory.inventoryId);
  assert.equal(body.rows.length, 6);
  assert.equal(body.rows.filter((r) => r.status === "external").length, 1);
  response = await coverage.GET(
    new Request(
      "http://localhost/api/document-coverage?cursor=3&inventory=" + allInventory.inventoryId,
    ),
  );
  assert.equal(response.status, 200);
  assert.equal((await response.json()).rows.length, 3);
  response = await coverage.GET(
    new Request("http://localhost/api/document-coverage?cursor=3&inventory=stale"),
  );
  assert.equal(response.status, 409);
  const bundle = load("app/api/document-bundle/route.ts"),
    request = (body) =>
      new Request("http://localhost/api/document-bundle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
  response = await bundle.POST(
    request({
      ids: allInventory.files.slice(0, 2).map((f) => f.id),
      inventoryId: allInventory.inventoryId,
    }),
  );
  assert.equal(response.status, 200);
  assert.equal(await response.text(), "synthetic-bundle");
  assert.equal(bundles, 1);
  response = await bundle.POST(request({ ids: [allInventory.files[0].id], inventoryId: "stale" }));
  assert.equal(response.status, 409);
  assert.equal(bundles, 1);
  const health = load("app/api/data-health/route.ts");
  response = await health.GET();
  assert.equal(response.status, 200);
  body = await response.json();
  assert.deepEqual(body.issues, workspaceHealth(data).issues);
  assert.equal(body.files.total, 5);
  assert.equal(body.files.available, 5);
  account = null;
  assert.equal(
    (await coverage.GET(new Request("http://localhost/api/document-coverage"))).status,
    401,
  );
  const beforeBytes = bytes([{ data }]),
    documentBytes = bytes([{ data: pick(documentWorkspaceFields) }]),
    healthBytes = bytes([{ data: pick(healthWorkspaceFields) }]);
  console.log(
    JSON.stringify(
      {
        operation: "document coverage or bundle per read",
        before: { dbRequests: 2, resultBytes: beforeBytes + 2 },
        after: { dbRequests: 2, resultBytes: documentBytes + 2 },
      },
      null,
      2,
    ),
  );
  console.log(
    JSON.stringify(
      {
        operation: "data health per read",
        before: { dbRequests: 2, resultBytes: beforeBytes + 2 },
        after: { dbRequests: 2, resultBytes: healthBytes + 2 },
      },
      null,
      2,
    ),
  );
  console.log(
    "Passed: identical inventory IDs, all task/asset/service/claim/subscription and external documents, unchanged health issues, account guards, pagination, stale inventory rejection and unchanged bundle inputs/content. Counts include existing CREATE TABLE plus SELECT; +2 bytes model its empty result array.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
