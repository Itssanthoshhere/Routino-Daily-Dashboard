const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { performance } = require("node:perf_hooks");
const { loader } = require("./helpers/phase1-fixtures.cjs");

const account = "synthetic@example.test";
const email = account;
const key = Buffer.alloc(32, 9).toString("base64");
const hash = (number) => number.toString(16).padStart(64, "0");
const checkpoint = (tasks) => ({
  version: hash(1),
  fields: { tasks: hash(2), notes: hash(3), coreRevision: hash(4) },
  records: { tasks: Object.fromEntries(tasks.map((task) => [task.id, hash(task.revision)])) },
});
const workspace = {
  tasks: Array.from({ length: 600 }, (_, index) => ({
    id: `task-${index}`,
    title: `Synthetic task ${index} ` + "details ".repeat(18),
    revision: index + 1,
  })),
  notes: [{ id: "note-1", content: "synthetic note " + "n".repeat(12000) }],
  coreRevision: 8,
  updatedAt: "2026-12-29T12:00:00.000Z",
};

function loadWorkspaceDelta(row, queryRows = []) {
  let count = 0;
  const sql = async () => {
    count++;
    return count === 1 ? [row] : queryRows;
  };
  const api = loader({ "@neondatabase/serverless": { neon: () => sql } });
  return { api: api("lib/workspaceDelta.ts"), queryCount: () => count };
}

function size(value) {
  return Buffer.byteLength(JSON.stringify(value), "utf8");
}
function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1)].toFixed(3));
}
function reductionPercent(reference, measured) {
  return Number((((reference - measured) / reference) * 100).toFixed(2));
}

function existingTransferProxies() {
  return ["scripts/test-phase1-empty-transfer.cjs", "scripts/test-phase1-core-cache.cjs"].map(
    (script) => {
      const result = spawnSync(process.execPath, [script], { encoding: "utf8" });
      if (result.status !== 0)
        throw new Error(result.stderr || result.stdout || `Failed ${script}`);
      const blocks = result.stdout.match(/^\{\n[\s\S]*?^\}/gm) || [];
      assert(blocks.length > 0, `No measurement found in ${script}`);
      return { script, results: blocks.map((block) => JSON.parse(block)) };
    },
  );
}

async function workspaceScenarios() {
  const initialCheckpoint = checkpoint(workspace.tasks);
  const initialRow = {
    version: initialCheckpoint.version,
    snapshot: workspace,
    initial_checkpoint: initialCheckpoint,
    updatedAt: workspace.updatedAt,
  };
  const initialHarness = loadWorkspaceDelta(initialRow);
  const initial = await initialHarness.api.readWorkspaceDelta(account, "core", null);
  const initialResponse = {
    authenticated: true,
    email,
    exists: true,
    data: initial.snapshot,
    dbStatus: {
      configured: true,
      provider: "neon-postgres",
      sourceLabel: "Neon Postgres",
    },
    workspaceCheckpoint: initial.checkpoint,
  };
  const initialResultBytes = size([initialRow]);

  const unchangedRow = {
    version: initialCheckpoint.version,
    unchanged: true,
    updatedAt: workspace.updatedAt,
  };
  const unchangedHarness = loadWorkspaceDelta(unchangedRow);
  const unchanged = await unchangedHarness.api.checkWorkspaceDeltaVersion(account, "core");
  const unchangedRequest = {
    scope: "core",
    expectedAccount: account,
    version: initialCheckpoint.version,
  };
  const unchangedResponse = { email, scope: "core", ...unchanged };

  const editedTask = { ...workspace.tasks[314], title: "Edited one synthetic task", revision: 9 };
  const nextCheckpoint = checkpoint(
    workspace.tasks.map((task, index) => (index === 314 ? editedTask : task)),
  );
  nextCheckpoint.version = hash(9);
  const patch = {
    checkpoint: nextCheckpoint,
    set: {},
    collections: { tasks: { items: [editedTask], order: workspace.tasks.map((task) => task.id) } },
  };
  const changedRow = {
    version: nextCheckpoint.version,
    patch,
    updatedAt: "2026-12-29T12:01:00.000Z",
  };
  const changedHarness = loadWorkspaceDelta(changedRow);
  const changed = await changedHarness.api.readWorkspaceDelta(account, "core", initialCheckpoint);
  const changedRequest = { scope: "core", expectedAccount: account, checkpoint: initialCheckpoint };
  const changedResponse = { email, scope: "core", delta: changed };

  assert.equal(initial.snapshot.tasks.length, 600);
  assert.equal(unchanged.version, initialCheckpoint.version);
  assert.equal(changed.collections.tasks.items.length, 1);
  assert.equal(changed.collections.tasks.order.length, 600);

  const baselineSnapshotBytes = size({
    authenticated: true,
    email,
    exists: true,
    data: workspace,
    dbStatus: {
      configured: true,
      provider: "neon-postgres",
      sourceLabel: "Neon Postgres",
    },
  });
  const initialWireBytes = size(initialResponse);
  const unchangedRoundTripBytes = size(unchangedRequest) + size(unchangedResponse);
  const changedRoundTripBytes = size(changedRequest) + size(changedResponse);
  const baselineEditResponseBytes = baselineSnapshotBytes;

  return {
    initialWorkspace: {
      syntheticRecords: workspace.tasks.length,
      fullSnapshotResponseBytes: baselineSnapshotBytes,
      snapshotWithCheckpointResponseBytes: initialWireBytes,
      checkpointOverheadBytes: initialWireBytes - baselineSnapshotBytes,
      mockedDatabaseResultBytes: initialResultBytes,
    },
    unchangedSync: {
      requests: unchangedHarness.queryCount(),
      requestBodyBytes: size(unchangedRequest),
      responseBodyBytes: size(unchangedResponse),
      roundTripBytes: unchangedRoundTripBytes,
      responseReductionVsFullSnapshotPercent: reductionPercent(
        baselineSnapshotBytes,
        size(unchangedResponse),
      ),
      mockedDatabaseResultBytes: size([unchangedRow]),
      fullSnapshotResponseBytes: baselineSnapshotBytes,
    },
    singleRecordEdit: {
      changedRecords: changed.collections.tasks.items.length,
      collectionOrderIds: changed.collections.tasks.order.length,
      requestBodyBytes: size(changedRequest),
      responseBodyBytes: size(changedResponse),
      roundTripBytes: changedRoundTripBytes,
      responseReductionVsFullSnapshotPercent: reductionPercent(
        baselineEditResponseBytes,
        size(changedResponse),
      ),
      fullSnapshotResponseBytes: baselineEditResponseBytes,
      mockedDatabaseResultBytes: size([changedRow]),
    },
  };
}

async function calendarScenarios() {
  const epoch = "12345678-1234-1234-1234-123456789abc";
  const token = (revision) =>
    Buffer.from(JSON.stringify([epoch, String(revision)])).toString("base64url");
  const event = {
    summary: "Synthetic calendar event",
    start: { dateTime: "2026-12-29T09:00:00Z" },
    end: { dateTime: "2026-12-29T10:00:00Z" },
    description: "synthetic event description " + "d".repeat(4000),
  };
  let stateRevision = "0";
  let rows = [];
  const queryBytes = [];
  const queryCounts = [];
  const sql = async (parts) => {
    const query = parts.join(" ");
    let result;
    if (query.includes("to_regclass")) result = [{ accounts: "accounts", state: "state" }];
    else if (query.includes("SELECT epoch::text")) result = [{ epoch, revision: stateRevision }];
    else if (query.includes("WITH changes AS")) result = rows;
    else if (query.includes("SELECT catalog_complete")) result = [{ catalog_complete: true }];
    else if (query.includes("SELECT name,calendar_id"))
      result = [{ name: "Synthetic calendar", calendar_id: "calendar-1", complete: true }];
    else if (query.includes("count(*)")) result = [{ count: 1200, earliest: null, latest: null }];
    else throw new Error(`Unexpected calendar query ${query.slice(0, 90)}`);
    queryBytes.push(size(result));
    queryCounts.push(query);
    return result;
  };
  const delta = loader({
    "@neondatabase/serverless": { neon: () => sql },
    "@/lib/timeAuditExclusions": { AUDIT_CALENDAR_EXCLUSIONS: [], AUDIT_TITLE_EXCLUSIONS: [] },
  })("lib/calendarHistoryDelta.ts");
  const unchanged = await delta.calendarHistoryChanges(account, token(0));
  const unchangedDbBytes = queryBytes.reduce((sum, value) => sum + value, 0);
  const unchangedRequests = queryCounts.length;
  queryBytes.length = 0;
  queryCounts.length = 0;
  stateRevision = "1";
  const projectedEvent = { ...event };
  delete projectedEvent.description;
  rows = [
    {
      revision: "1",
      kind: "event",
      calendar_id: "calendar-1",
      event_id: "event-1",
      payload: projectedEvent,
      name: "Synthetic calendar",
    },
  ];
  const changed = await delta.calendarHistoryChanges(account, token(0));
  const changedDbBytes = queryBytes.reduce((sum, value) => sum + value, 0);
  const changedRequests = queryCounts.length;
  const changedFullHistory = Array.from({ length: 1200 }, (_, index) => ({
    ...projectedEvent,
    id: `history:calendar-1:event-${index}`,
    calendarId: "calendar-1",
    calendarSummary: "Synthetic calendar",
    source: "google",
  }));
  assert.equal(unchanged.changes.length, 0);
  assert.equal(changed.changes.length, 1);
  assert.equal(changed.changes[0].event.description, undefined);
  return {
    syntheticHistoryEvents: changedFullHistory.length,
    unchangedHistory: {
      databaseRequests: unchangedRequests,
      mockedDatabaseResultBytes: unchangedDbBytes,
      responseBytes: size(unchanged),
    },
    oneEventChanged: {
      changedEvents: changed.changes.length,
      databaseRequests: changedRequests,
      mockedDatabaseResultBytes: changedDbBytes,
      responseBytes: size(changed),
      fullHistorySnapshotResponseBytes: size(changedFullHistory),
      versusFullHistorySnapshotReductionPercent: reductionPercent(
        size(changedFullHistory),
        size(changed),
      ),
    },
  };
}

function backupScenario() {
  const encryption = loader()("lib/backupEncryption.ts");
  const plainBytes = size(workspace);
  const encryptedBytes = Buffer.byteLength(
    encryption.encryptBackup(account, workspace, key),
    "utf8",
  );
  assert(encryptedBytes > 0);
  return {
    plaintextJsonBytes: plainBytes,
    encryptedCompressedEnvelopeBytes: encryptedBytes,
    algorithm: "AES-256-GCM + gzip",
  };
}

async function latencyScenario() {
  const times = [];
  const version = hash(1);
  const route = loader({
    "next/server": { NextResponse: { json: (body, options) => Response.json(body, options) } },
    "@/lib/auth": { auth: async () => ({ user: { email: account } }) },
    "@/lib/databaseQuota": { databaseFailure: () => ({ error: "synthetic failure" }) },
    "@/lib/workspaceDelta": {
      validDeltaCheckpoint: () => true,
      validDeltaVersion: (value) => typeof value === "string" && /^[a-f0-9]{64}$/.test(value),
      checkWorkspaceDeltaVersion: async () => ({ version, updatedAt: workspace.updatedAt }),
      readWorkspaceDelta: async () => ({
        checkpoint: checkpoint(workspace.tasks),
        unchanged: true,
      }),
    },
  })("app/api/workspace-delta/route.ts");
  for (let index = 0; index < 100; index++) {
    const started = performance.now();
    const response = await route.POST(
      new Request("http://localhost/api/workspace-delta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope: "core", expectedAccount: account, version }),
      }),
    );
    assert.equal(response.status, 200);
    await response.arrayBuffer();
    times.push(performance.now() - started);
  }
  return {
    iterations: times.length,
    p50Ms: percentile(times, 0.5),
    p95Ms: percentile(times, 0.95),
    measuredPath: "actual workspace-delta route with mocked auth and immediate mocked database",
  };
}

async function main() {
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "synthetic-benchmark-only";
  try {
    const workspaceResults = await workspaceScenarios();
    const oneDeviceBytes = workspaceResults.unchangedSync.roundTripBytes;
    const oneDeviceDatabaseBytes = workspaceResults.unchangedSync.mockedDatabaseResultBytes;
    const result = {
      kind: "synthetic-mocked-database-and-local-function-measurements",
      node: process.version,
      byteUnit:
        "UTF-8 JSON bytes for mocked database results or serialized request/response bodies",
      latencyNote:
        "Local JavaScript function time with an immediate mocked database, not network or Neon query latency.",
      productionNeonQueried: false,
      ...workspaceResults,
      calendarHistory: await calendarScenarios(),
      backupSize: backupScenario(),
      multipleActiveDevices: [1, 2, 4, 8].map((activeDevices) => ({
        activeDevices,
        simulatedChecksPerMinute: activeDevices * 2,
        aggregateRequestAndResponseBytesPerMinute: oneDeviceBytes * activeDevices * 2,
        aggregateMockedDatabaseResultBytesPerMinute: oneDeviceDatabaseBytes * activeDevices * 2,
        assumption:
          "one unchanged core check every 30 seconds per active device; cross-tab coordination and tracker checks excluded",
      })),
      responseLatency: await latencyScenario(),
      existingRegressionProxies: existingTransferProxies(),
    };
    assert.equal(
      result.multipleActiveDevices[0].aggregateRequestAndResponseBytesPerMinute,
      oneDeviceBytes * 2,
    );
    console.log(JSON.stringify(result, null, 2));
  } finally {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
