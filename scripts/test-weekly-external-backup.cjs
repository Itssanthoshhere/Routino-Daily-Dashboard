const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
function load(file, mocks) {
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
  const oldUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "mock-only";
  try {
    async function run(now, backups, unreadable = []) {
      const RealDate = Date;
      const fixed = RealDate.parse(now);
      global.Date = class extends RealDate {
        constructor(...args) {
          super(...(args.length ? args : [fixed]));
        }
        static now() {
          return fixed;
        }
      };
      try {
        const queries = [],
          created = [],
          attachments = [];
        const sql = async (parts) => {
          const q = parts.join(" ");
          queries.push(q);
          if (q.includes("SELECT email FROM")) return [{ email: "a@example.test" }];
          if (q.includes("SELECT DISTINCT p.value"))
            return [{ path: "subscription-documents/a/new.pdf" }];
          if (q.includes("SELECT data,"))
            return [{ data: { tasks: [] }, fingerprint: "a".repeat(64) }];
          if (q.includes("AS fingerprint")) return [{ fingerprint: "a".repeat(64) }];
          throw Error("Unexpected query");
        };
        const scheduled = load("lib/scheduledExternalBackups.ts", {
          "@neondatabase/serverless": { neon: () => sql },
          "@/lib/backupDeadline": { backupSignal: () => undefined },
          "@/lib/externalBackups": {
            externalBackupConfigured: () => true,
            listExternalBackups: async () => backups.map((id) => ({ id })),
            readExternalBackup: async (_, id) => {
              if (unreadable.includes(id)) throw Error("Invalid copy");
              return { data: { tasks: [] }, workspaceFingerprint: "a".repeat(64) };
            },
            createExternalBackup: async (_, data, options) => created.push({ data, options }),
          },
          "@/lib/attachmentBackups": {
            backupAttachments: async (_, data) => attachments.push(data),
          },
        });
        const result = await scheduled.backupExternalWorkspaces(fixed + 50000);
        assert.equal(result.verified, 1);
        assert.equal(result.failed, 0);
        assert.equal(result.attachmentFailures, 0);
        return { queries, created, attachments };
      } finally {
        global.Date = RealDate;
      }
    }
    const sameWeek = await run("2026-12-30T21:00:00Z", ["2026-12-28.json.enc"]);
    assert.equal(sameWeek.created.length, 0);
    assert(!sameWeek.queries.some((q) => q.includes("SELECT data,")));
    assert.deepEqual(sameWeek.attachments, [["subscription-documents/a/new.pdf"]]);
    const nextWeek = await run("2027-01-04T00:00:00Z", ["2026-12-28.json.enc"]);
    assert.equal(nextWeek.created.length, 1);
    const invalid = await run(
      "2026-12-30T21:00:00Z",
      ["2026-12-28.json.enc"],
      ["2026-12-28.json.enc"],
    );
    assert.equal(invalid.created.length, 1);
    const sunday = await run("2027-01-03T23:59:59Z", ["2026-12-28.json.enc"]);
    assert.equal(sunday.created.length, 0);
    console.log(
      "Weekly backup checks passed: UTC boundaries, verified copies, retry, and daily attachment catch-up.",
    );
  } finally {
    if (oldUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = oldUrl;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
