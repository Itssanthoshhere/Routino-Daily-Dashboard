const assert = require("node:assert/strict");
const { loader } = require("./helpers/phase1-fixtures.cjs");

async function main() {
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "synthetic-contract-only";
  try {
    const hash = (character) => character.repeat(64);
    const initial = {
      version: hash("a"),
      fields: { tasks: hash("b") },
      records: { tasks: { one: hash("b"), two: hash("c") } },
    };
    const next = {
      version: hash("d"),
      fields: { tasks: hash("e") },
      records: { tasks: { one: hash("e") } },
    };
    const snapshot = { tasks: [{ id: "one", title: "old" }, { id: "two" }] };
    const patch = {
      checkpoint: next,
      set: {},
      collections: { tasks: { items: [{ id: "one", title: "edited" }], order: ["one"] } },
    };
    let row = {
      version: initial.version,
      snapshot,
      initial_checkpoint: initial,
      updatedAt: "first",
    };
    const load = loader({
      "@neondatabase/serverless": { neon: () => async () => [row] },
      "next/server": { NextResponse: { json: (body, options) => Response.json(body, options) } },
      "@/lib/auth": { auth: async () => ({ user: { email: "owner@example.test" } }) },
    });
    const route = load("app/api/workspace-delta/route.ts");
    const { validDeltaCheckpoint } = load("lib/workspaceDelta.ts");
    const { applyWorkspaceDelta } = load("lib/workspaceDeltaClient.ts");
    const post = (checkpoint, expectedAccount = "owner@example.test") =>
      route.POST(
        new Request("http://localhost/api/workspace-delta", {
          method: "POST",
          body: JSON.stringify({ scope: "core", expectedAccount, checkpoint }),
        }),
      );
    const first = await (await post(null)).json();
    assert.equal(first.email, "owner@example.test");
    assert.equal(first.scope, "core");
    assert(validDeltaCheckpoint(first.delta.checkpoint));
    assert.deepEqual(first.delta.snapshot, snapshot);
    row = { version: initial.version, unchanged: true, updatedAt: "second" };
    const unchanged = await (await post(initial)).json();
    assert.deepEqual(applyWorkspaceDelta(snapshot, initial, unchanged.delta), {
      ...snapshot,
      updatedAt: "second",
    });
    row = { version: next.version, patch, updatedAt: "third" };
    const changed = await (await post(initial)).json();
    assert(validDeltaCheckpoint(changed.delta.checkpoint));
    assert.deepEqual(applyWorkspaceDelta(snapshot, initial, changed.delta), {
      tasks: [{ id: "one", title: "edited" }],
    });
    assert.equal((await post(initial, "other@example.test")).status, 409);
    assert.equal((await post({ ...initial, version: "invalid" })).status, 400);
    console.log(
      "Passed: serialized snapshot, unchanged timestamp, edit/deletion and account/checkpoint contracts. Database mocked.",
    );
  } finally {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
