const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
function load(file, mocks = {}) {
  const mod = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  new Function("require", "module", "exports", source)(
    (name) => mocks[name] || require(name),
    mod,
    mod.exports,
  );
  return mod.exports;
}
(async () => {
  const encryption = load("lib/backupEncryption.ts");
  const key = Buffer.alloc(32, 9).toString("base64");
  const fingerprint = "a".repeat(64),
    other = "b".repeat(64);
  const email = "owner@example.test",
    data = { tasks: [{ id: "one" }] };
  const envelope = encryption.encryptBackup(email, data, key, fingerprint);
  const previous = encryption.decryptBackup(email, envelope, key);
  assert.equal(previous.workspaceFingerprint, fingerprint);
  assert.deepEqual(previous.data, data);
  assert.throws(() => encryption.decryptBackup("other@example.test", envelope, key));
  assert.equal(
    encryption.decryptBackup(email, encryption.encryptBackup(email, data, key), key)
      .workspaceFingerprint,
    undefined,
  );
  const previousUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "mock-only";
  try {
    async function scenario(prior, version, currentVersion = version, readError = false) {
      const queries = [],
        saved = [],
        attachments = [];
      const sql = async (parts) => {
        const query = parts.join(" ");
        queries.push(query);
        if (query.includes("SELECT email FROM")) return [{ email }];
        if (query.includes("SELECT data,"))
          return [{ data: { tasks: [{ id: "new" }] }, fingerprint: currentVersion }];
        if (query.includes("AS fingerprint")) return [{ fingerprint: version }];
        throw Error("Unexpected query");
      };
      const scheduled = load("lib/scheduledExternalBackups.ts", {
        "@neondatabase/serverless": { neon: () => sql },
        "@/lib/backupDeadline": { backupSignal: () => undefined },
        "@/lib/externalBackups": {
          externalBackupConfigured: () => true,
          listExternalBackups: async () => (prior ? [{ id: "2026-12-01.json.enc" }] : []),
          readExternalBackup: async () => {
            if (readError) throw Error("unreadable");
            return prior;
          },
          createExternalBackup: async (account, snapshot, options) =>
            saved.push({ account, snapshot, options }),
        },
        "@/lib/attachmentBackups": {
          backupAttachments: async (account, snapshot) => attachments.push({ account, snapshot }),
        },
      });
      const report = await scheduled.backupExternalWorkspaces();
      assert.equal(report.verified, 1);
      assert.equal(report.failed, 0);
      assert.equal(saved[0].options.includeAttachments, false);
      assert.deepEqual(attachments[0].snapshot, saved[0].snapshot);
      return {
        fullReads: queries.filter((q) => q.includes("SELECT data,")).length,
        saved: saved[0],
      };
    }
    const unchanged = await scenario(previous, fingerprint);
    assert.equal(unchanged.fullReads, 0);
    assert.deepEqual(unchanged.saved.snapshot, data);
    assert.equal(unchanged.saved.options.workspaceFingerprint, fingerprint);
    for (const result of [
      await scenario(previous, other, fingerprint),
      await scenario(null, fingerprint),
      await scenario({ data }, fingerprint),
      await scenario(previous, fingerprint, other, true),
    ]) {
      assert.equal(result.fullReads, 1);
      assert.equal(result.saved.snapshot.tasks[0].id, "new");
      assert.match(result.saved.options.workspaceFingerprint, /^[a-f0-9]{64}$/);
    }
    const raced = await scenario(previous, other, fingerprint);
    assert.equal(raced.saved.options.workspaceFingerprint, fingerprint);
    const changed = await scenario(previous, other);
    assert.equal(changed.saved.options.workspaceFingerprint, other);
    console.log(
      "External backup transfer checks passed: encrypted reuse, changed, legacy, missing, unreadable and concurrent snapshots.",
    );
  } finally {
    if (previousUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousUrl;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
