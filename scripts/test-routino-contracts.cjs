const assert = require("node:assert/strict");
const Ajv = require("ajv");
const { webcrypto } = require("node:crypto");
const contract = require("../contracts/routino-data.v1.schema.json");
const { loader } = require("./helpers/phase1-fixtures.cjs");

const account = "owner@example.test";
const timestamp = "2026-12-29T10:00:00.000Z";
const digest = (char) => char.repeat(64);
const ajv = new Ajv({ allErrors: true });
const validators = Object.fromEntries(
  Object.keys(contract.definitions).map((name) => [
    name,
    ajv.compile({
      $schema: contract.$schema,
      definitions: contract.definitions,
      $ref: `#/definitions/${name}`,
    }),
  ]),
);
function conforms(name, value) {
  const validate = validators[name];
  assert(validate(value), `${name} contract failed: ${JSON.stringify(validate.errors)}`);
}
function doesNotConform(name, value) {
  assert.equal(
    validators[name](value),
    false,
    `${name} unexpectedly accepted ${JSON.stringify(value)}`,
  );
}
function routeLoader(mocks) {
  return loader(mocks);
}

async function workspaceContracts() {
  const checkpoint = {
    version: digest("a"),
    fields: { tasks: digest("b") },
    records: { tasks: { t1: digest("c"), t2: digest("d") } },
  };
  const nextCheckpoint = {
    version: digest("e"),
    fields: { tasks: digest("f") },
    records: { tasks: { t1: digest("1") } },
  };
  const snapshot = { tasks: [{ id: "t1", title: "Synthetic" }, { id: "t2" }] };
  let mode = "snapshot",
    signedIn = true;
  const deltaApi = {
    validDeltaCheckpoint: (value) => validators.deltaCheckpoint(value),
    validDeltaVersion: (value) => validators.sha256(value),
    checkWorkspaceDeltaVersion: async () => ({ version: checkpoint.version, updatedAt: timestamp }),
    readWorkspaceDelta: async (_email, _scope, prior) => {
      if (!prior) return { checkpoint, snapshot, updatedAt: timestamp };
      return mode === "unchanged"
        ? { checkpoint, unchanged: true, updatedAt: timestamp }
        : {
            checkpoint: nextCheckpoint,
            set: {},
            collections: { tasks: { items: [{ id: "t1", title: "Edited" }], order: ["t1"] } },
            updatedAt: timestamp,
          };
    },
  };
  const route = routeLoader({
    "next/server": { NextResponse: { json: (body, init) => Response.json(body, init) } },
    "@/lib/auth": { auth: async () => (signedIn ? { user: { email: account } } : null) },
    "@/lib/databaseQuota": { databaseFailure: () => ({ error: "Synthetic failure" }) },
    "@/lib/workspaceDelta": deltaApi,
  })("app/api/workspace-delta/route.ts");
  const post = (body) =>
    route.POST(
      new Request("http://local/api/workspace-delta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );

  const versionRequest = { scope: "core", expectedAccount: account, version: checkpoint.version };
  conforms("workspaceDeltaRequest", versionRequest);
  const versionResponse = await (await post(versionRequest)).json();
  conforms("workspaceVersionResponse", versionResponse);

  const initialRequest = { scope: "core", expectedAccount: account, checkpoint: null };
  conforms("workspaceDeltaRequest", initialRequest);
  const initialResponse = await (await post(initialRequest)).json();
  conforms("workspaceDeltaResponse", initialResponse);
  assert.deepEqual(initialResponse.delta.snapshot, snapshot);

  mode = "unchanged";
  const unchangedResponse = await (
    await post({
      scope: "core",
      expectedAccount: account,
      checkpoint,
    })
  ).json();
  conforms("workspaceDeltaResponse", unchangedResponse);
  assert.equal(unchangedResponse.delta.unchanged, true);

  mode = "changed";
  const changedResponse = await (
    await post({
      scope: "core",
      expectedAccount: account,
      checkpoint,
    })
  ).json();
  conforms("workspaceDeltaResponse", changedResponse);
  assert.deepEqual(changedResponse.delta.collections.tasks.order, ["t1"]);
  assert.deepEqual(changedResponse.delta.collections.tasks.items, [{ id: "t1", title: "Edited" }]);
  const { applyWorkspaceDelta } = loader()("lib/workspaceDeltaClient.ts");
  assert.deepEqual(applyWorkspaceDelta(snapshot, checkpoint, changedResponse.delta), {
    tasks: [{ id: "t1", title: "Edited" }],
  });

  const snapshotRoute = routeLoader({
    "next/server": { NextResponse: { json: (body, init) => Response.json(body, init) } },
    "@/lib/auth": { auth: async () => ({ user: { email: account } }) },
    "@/lib/databaseQuota": { databaseFailure: () => ({ error: "Synthetic failure" }) },
    "@/lib/workspaceDelta": {
      readWorkspaceDelta: async () => ({ checkpoint, snapshot, updatedAt: timestamp }),
    },
    "@/lib/workspacePatch": {},
    "@/lib/workspaceProjection": {},
    "@/lib/serverTiming": {
      createServerTiming: () => ({ measure: async (_name, fn) => fn(), header: () => "" }),
    },
    "@/lib/timeAway": {},
    "@/lib/habitMerge": {},
    "@/lib/collectionChanges": {},
    "@/lib/workspaceValidation": {},
    "@/lib/taskActivity": {},
    "@/lib/taskRecurrence": {},
    "@/lib/taskMerge": {},
    "@/lib/subscriptionValidation": {},
    "@/lib/db": {
      getDatabaseStatus: () => ({
        configured: true,
        provider: "neon-postgres",
        sourceLabel: "Neon Postgres",
      }),
      getWorkspaceForSync: async () => ({ data: snapshot }),
      getUserWorkspace: async () => snapshot,
      saveUserWorkspace: async () => ({ success: true }),
    },
  })("app/api/user-data/route.ts");
  const response = await snapshotRoute.GET(
    new Request("http://local/api/user-data?scope=core&delta=1"),
  );
  conforms("workspaceSnapshotResponse", await response.json());

  assert.equal(
    (await post({ scope: "core", expectedAccount: "other@example.test", checkpoint })).status,
    409,
  );
  signedIn = false;
  assert.equal((await post({ scope: "core", expectedAccount: account, checkpoint })).status, 401);
  doesNotConform("workspaceDeltaRequest", {
    scope: "core",
    expectedAccount: account,
    version: "bad",
  });
}

async function backupContracts() {
  const encryption = loader()("lib/backupEncryption.ts");
  const key = Buffer.alloc(32, 4).toString("base64");
  const data = { tasks: [{ id: "t", title: "Synthetic task" }] };
  const encrypted = encryption.encryptBackup(account, data, key, digest("f"));
  conforms("encryptedBackupEnvelope", JSON.parse(encrypted));
  const decrypted = encryption.decryptBackup(account, encrypted, key);
  conforms("encryptedBackupPayload", decrypted);
  doesNotConform("encryptedBackupEnvelope", { ...JSON.parse(encrypted), extra: true });
  assert.throws(() => encryption.decryptBackup("other@example.test", encrypted, key));

  const priorGlobals = {
    crypto: global.crypto,
    window: global.window,
    document: global.document,
    createObjectURL: URL.createObjectURL,
    revokeObjectURL: URL.revokeObjectURL,
  };
  const priorLocalStorage = Object.getOwnPropertyDescriptor(global, "localStorage");
  let fileBlob;
  const store = new Map();
  global.crypto = webcrypto;
  Object.defineProperty(global, "localStorage", {
    configurable: true,
    value: {
      getItem: (name) => store.get(name) || null,
      setItem: (name, value) => store.set(name, value),
    },
  });
  global.window = { dispatchEvent: () => {} };
  global.document = {
    body: { appendChild: () => {} },
    createElement: () => ({ click: () => {}, remove: () => {} }),
  };
  URL.createObjectURL = (blob) => {
    fileBlob = blob;
    return "blob:synthetic";
  };
  URL.revokeObjectURL = () => {};
  try {
    const freshness = loader({
      "@/lib/accountStorage": { writeBrowserStorage: (name, value) => store.set(name, value) },
    })("lib/backupFreshness.ts");
    assert.equal(
      await freshness.requestWorkspaceExport(data, account, "Routino", () => true),
      true,
    );
    const portable = JSON.parse(await fileBlob.text());
    conforms("plainBackupExport", portable);
    assert.deepEqual(portable.data, data);
  } finally {
    global.crypto = priorGlobals.crypto;
    if (priorLocalStorage) Object.defineProperty(global, "localStorage", priorLocalStorage);
    else delete global.localStorage;
    global.window = priorGlobals.window;
    global.document = priorGlobals.document;
    URL.createObjectURL = priorGlobals.createObjectURL;
    URL.revokeObjectURL = priorGlobals.revokeObjectURL;
  }

  let signedIn = true;
  const restoreRoute = loader({
    "next/server": { NextResponse: { json: (body, init) => Response.json(body, init) } },
    "@/lib/auth": { auth: async () => (signedIn ? { user: { email: account } } : null) },
    "@/lib/db": {
      getDatabaseStatus: () => ({ provider: "neon-postgres" }),
      getUserWorkspace: async () => ({ updatedAt: timestamp }),
    },
    "@/lib/restorePreview": {
      buildRestorePreview: () => ({ changed: 1 }),
      databaseRestoreTarget: (_current, backup) => backup,
    },
    "@/lib/workspaceBackups": {
      backupWorkspace: async () => "backup-1",
      listWorkspaceBackups: async () => [],
      readWorkspaceBackup: async () => ({ data, createdAt: timestamp }),
      restoreWorkspaceBackup: async () => ({ success: true }),
    },
  })("app/api/workspace-backups/route.ts");
  const getRequest = new Request("http://local/api/workspace-backups?id=backup-1");
  Object.defineProperty(getRequest, "nextUrl", { value: new URL(getRequest.url) });
  conforms("backupSnapshotResponse", await (await restoreRoute.GET(getRequest)).json());
  const restore = {
    action: "restore",
    id: "backup-1",
    expectedUpdatedAt: timestamp,
    expectedAccount: account,
  };
  conforms("backupRestoreRequest", restore);
  const postRestore = (body) =>
    restoreRoute.POST(
      new Request("http://local/api/workspace-backups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
  assert.equal((await postRestore(restore)).status, 200);
  assert.equal(
    (await postRestore({ ...restore, expectedAccount: "other@example.test" })).status,
    409,
  );
}

async function sharedLinkContracts() {
  const { sharedLinkDraft } = loader()("lib/sharedLink.ts");
  const input = {
    url: "https://example.test/article",
    title: "Synthetic title",
    text: "Useful note",
  };
  conforms("sharedLinkInput", input);
  const draft = sharedLinkDraft(input);
  conforms("sharedLinkDraft", draft);
  doesNotConform("sharedLinkDraft", {
    url: "javascript:alert(1)",
    title: "Unsafe",
    notes: "",
  });

  const route = loader({ "@/lib/sharedLink": { sharedLinkDraft } })("app/api/share-link/route.ts");
  const request = new Request("https://routino.test/api/share-link", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(input),
  });
  const response = await route.POST(request);
  assert.equal(response.status, 303);
  const destination = new URL(response.headers.get("Location"), request.url);
  const fragment = Object.fromEntries(new URLSearchParams(destination.hash.slice(1)));
  conforms("sharedLinkRedirect", fragment);
  assert.equal(fragment.url, draft.url);
  assert.equal(response.headers.get("Referrer-Policy"), "no-referrer");

  const invalidResponse = await route.POST(
    new Request("https://routino.test/api/share-link", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ text: "No URL in this text" }),
    }),
  );
  const invalidDestination = new URL(invalidResponse.headers.get("Location"), request.url);
  conforms(
    "sharedLinkInvalidRedirect",
    Object.fromEntries(new URLSearchParams(invalidDestination.hash.slice(1))),
  );
}

function pendingSaveContracts() {
  const storage = new Map([
    [
      `routino_workspace_pending:${account}`,
      JSON.stringify({ tasks: [{ id: "pending" }], expectedAccount: account }),
    ],
    [
      `routino_trackers_v2:${account}`,
      JSON.stringify({ pending: true, changedFields: { subscriptions: [] } }),
    ],
    ["routino_workspace_pending:other@example.test", "PRIVATE OTHER ACCOUNT DATA"],
  ]);
  const before = new Map(storage);
  const reads = [];
  const reader = {
    getItem: (name) => {
      reads.push(name);
      return storage.get(name) || null;
    },
  };
  const pending = loader()("lib/pendingSaveExport.ts").pendingSaveSnapshot(
    reader,
    " OWNER@example.test ",
    new Date(timestamp),
  );
  conforms("pendingSaveExport", pending);
  assert.deepEqual(storage, before, "export must not clear or rewrite pending queues");
  assert(
    reads.every((name) => name.includes(account)),
    "export must read only the selected account's queues",
  );
  assert.equal(pending.core.tasks[0].id, "pending");
  assert.equal(pending.trackers.pending, true);
  const status = loader()("lib/resumeSyncStatus.ts").pendingResumeChanges(reader, account);
  conforms("pendingSyncState", status);
  assert.equal(status.pending, true);
  const corrupt = loader()("lib/resumeSyncStatus.ts").pendingResumeChanges(
    { getItem: () => "invalid" },
    account,
  );
  conforms("pendingSyncState", corrupt);
  assert.equal(corrupt.unreadable, true);
}

async function recoveryContracts() {
  let signedIn = true,
    account = "owner@example.test";
  const request = {
    expectedAccount: account,
    selection: { field: "tasks", id: "synthetic-task" },
    version: digest("a"),
    backupId: "backup-1",
  };
  conforms("selectiveRecoveryRequest", request);
  doesNotConform("selectiveRecoveryRequest", {
    ...request,
    selection: { field: "unknownCollection", id: "synthetic-task" },
  });
  const route = loader({
    "next/server": { NextResponse: { json: (body, init) => Response.json(body, init) } },
    "@/lib/auth": { auth: async () => (signedIn ? { user: { email: account } } : null) },
    "@/lib/workspaceBackups": { readWorkspaceBackup: async () => ({ data: { tasks: [] } }) },
    "@/lib/workspaceRecovery": {
      readRecoveryWorkspace: async () => ({}),
      recoverWorkspaceRecord: async () => ({ success: true }),
    },
    "@/lib/selectiveRecovery": {
      recoveryFields: ["tasks"],
      selectedRecoveryRecord: () => ({ id: "synthetic-task" }),
    },
  })("app/api/workspace-recovery/route.ts");
  const post = (value) =>
    route.POST(
      new Request("http://local/api/workspace-recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      }),
    );
  assert.equal((await post(request)).status, 200);
  assert.equal((await post({ ...request, expectedAccount: "other@example.test" })).status, 409);
  signedIn = false;
  assert.equal((await post(request)).status, 401);
}

async function main() {
  const originalDatabaseUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "synthetic-contract-only";
  try {
    await workspaceContracts();
    await backupContracts();
    await sharedLinkContracts();
    pendingSaveContracts();
    await recoveryContracts();
    console.log(
      "Passed: versioned workspace sync, delta/deletion, backup export/envelope/restore, shared-link redirect, account isolation, selective recovery and offline pending-save contracts. All data synthetic; server dependencies mocked.",
    );
  } finally {
    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
