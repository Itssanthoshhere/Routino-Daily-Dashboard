const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
function loader(mocks = {}) {
  const cache = {};
  return function load(file) {
    if (cache[file]) return cache[file].exports;
    const m = { exports: {} };
    cache[file] = m;
    new Function(
      "require",
      "module",
      "exports",
      ts.transpileModule(fs.readFileSync(file, "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
        },
      }).outputText,
    )(
      (name) =>
        mocks[name] ||
        (name.startsWith("@/") ? load(name.slice(2) + ".ts") : require(name)),
      m,
      m.exports,
    );
    return m.exports;
  };
}
(async () => {
  const env = {
    WORKSPACE_BACKUP_KEY: process.env.WORKSPACE_BACKUP_KEY,
    BLOB_READ_WRITE_TOKEN: process.env.BLOB_READ_WRITE_TOKEN,
    DATABASE_URL: process.env.DATABASE_URL,
  };
  process.env.WORKSPACE_BACKUP_KEY = Buffer.alloc(32, 4).toString("base64");
  process.env.BLOB_READ_WRITE_TOKEN = "mock-only";
  process.env.DATABASE_URL = "mock";
  try {
    const paths = new Map(),
      operations = [];
    let attachmentFails = false;
    const today = new Date().toISOString().slice(0, 10);
    const mockBlob = {
      list: async ({ prefix }) => {
        operations.push("list");
        return {
          blobs: [...paths.keys()]
            .filter((key) => key.startsWith(prefix))
            .map((pathname) => ({
              pathname,
              uploadedAt: new Date(
                pathname.includes("2000-01-01")
                  ? "2000-01-01T00:00:00Z"
                  : Date.now(),
              ),
              size: paths.get(pathname).length,
            })),
        };
      },
      put: async (path, body, options) => {
        operations.push("snapshot");
        assert(options.abortSignal);
        assert.equal(options.allowOverwrite, false);
        paths.set(path, body);
      },
      get: async (path) => {
        operations.push("verify");
        const body = paths.get(path);
        return body
          ? {
              statusCode: 200,
              blob: { size: body.length },
              stream: new Response(body).body,
            }
          : null;
      },
      del: async (pathsToDelete, options) => {
        assert(options.abortSignal);
        operations.push("cleanup");
        for (const path of pathsToDelete) paths.delete(path);
      },
    };
    const load = loader({
      "@vercel/blob": mockBlob,
      "@/lib/attachmentBackups": {
        backupAttachments: async () => {
          operations.push("attachments");
          if (attachmentFails) throw Error("slow copy");
          return { complete: true, verified: 1, created: 1 };
        },
      },
    });
    const external = load("lib/externalBackups.ts"),
      data = { tasks: [{ id: "keep", title: "Example" }] };
    const before = JSON.stringify(data);
    const result = await external.createExternalBackup(
      "owner@example.test",
      data,
    );
    assert.equal(result.verified, true);
    assert(operations.indexOf("snapshot") < operations.indexOf("attachments"));
    assert(operations.indexOf("verify") < operations.indexOf("attachments"));
    assert.equal(JSON.stringify(data), before);
    const path = [...paths.keys()][0];
    paths.set(path.replace(today, "2000-01-01"), "expired");
    attachmentFails = true;
    operations.length = 0;
    const again = await external.createExternalBackup(
      "owner@example.test",
      data,
    );
    assert.equal(again.created, false);
    assert.equal(again.attachments.complete, false);
    assert(operations.includes("cleanup"));
    assert(![...paths.keys()].some((key) => key.includes("2000-01-01")));
    assert(paths.has(path));
    operations.length = 0;
    await external.createExternalBackup("owner@example.test", data, {
      includeAttachments: false,
    });
    assert(!operations.includes("attachments"));
    const { backupSignal, backupText } = load("lib/backupDeadline.ts");
    assert.throws(() => backupSignal(Date.now() - 1), /budget/);
    let cancelled = false;
    const keepAlive = setInterval(() => {}, 1000);
    try {
      await assert.rejects(
        backupText(
          new ReadableStream({
            pull() {
              return new Promise(() => {});
            },
            cancel() {
              cancelled = true;
            },
          }),
          Date.now() + 15,
        ),
      );
    } finally {
      clearInterval(keepAlive);
    }
    assert.equal(cancelled, true);
    let time = 1000;
    const oldNow = Date.now;
    Date.now = () => time;
    try {
      const order = [];
      const sql = async (parts) => {
        const query = parts.join(" ");
        if (query.includes("SELECT email FROM")) return [
          { email: "a@example.test" }, { email: "b@example.test" },
        ];
        if (query.includes("SELECT data,")) return [{ data: {}, fingerprint: "a".repeat(64) }];
        if (query.includes("AS fingerprint")) return [{ fingerprint: "a".repeat(64) }];
        throw Error("Unexpected backup query");
      };
      const scheduled = loader({
        "@neondatabase/serverless": { neon: () => sql },
        "@/lib/externalBackups": {
          externalBackupConfigured: () => true,
          listExternalBackups: async () => [],
          readExternalBackup: async () => null,
          createExternalBackup: async (email, _, options) => {
            assert.equal(options.includeAttachments, false);
            order.push("snapshot:" + email);
          },
        },
        "@/lib/attachmentBackups": {
          backupAttachments: async (email) => {
            order.push("attachments:" + email);
            time = 2000;
            throw Error("budget");
          },
        },
      })("lib/scheduledExternalBackups.ts");
      const report = await scheduled.backupExternalWorkspaces(1500);
      assert.equal(report.verified, 2);
      assert.equal(report.attachmentFailures, 2);
      assert.deepEqual(order, [
        "snapshot:a@example.test",
        "snapshot:b@example.test",
        "attachments:a@example.test",
      ]);
      await assert.rejects(scheduled.backupExternalWorkspaces(500), /budget/);
      time = 1000;
      const limited = loader({
        "@neondatabase/serverless": {neon: () => sql},
        "@/lib/externalBackups": {externalBackupConfigured: () => true, listExternalBackups: async () => [], readExternalBackup: async () => null, createExternalBackup: async () => {time = 2000;}},
        "@/lib/attachmentBackups": {backupAttachments: async () => {throw Error("must be deferred");}},
      })("lib/scheduledExternalBackups.ts");
      const partial = await limited.backupExternalWorkspaces(1500);
      assert.equal(partial.verified, 1);
      assert.equal(partial.deferred, 1);
      assert.equal(partial.attachmentFailures, 1);

    } finally {
      Date.now = oldNow;
    }
    // Verify actual Next.js header precedence: a preconfigured DENY suppresses route SAMEORIGIN.
    const { sendResponse } = require("next/dist/server/send-response");
    const config = (await import("../next.config.mjs")).default;
    const {
      getPathMatch,
    } = require("next/dist/shared/lib/router/utils/path-match");
    const apply = async (path, routeHeader) => {
      const headers = new Map();
      for (const rule of await config.headers())
        if (getPathMatch(rule.source)(path))
          for (const h of rule.headers)
            headers.set(h.key.toLowerCase(), h.value);
      await sendResponse(
        { method: "HEAD" },
        {
          getHeader: (n) => headers.get(n),
          appendHeader: (n, v) => headers.set(n, v),
          originalResponse: { end() {} },
        },
        new Response(null, { headers: { "X-Frame-Options": routeHeader } }),
      );
      return headers.get("x-frame-options");
    };
    assert.equal(await apply("/dashboard", "SAMEORIGIN"), "DENY");
    assert.equal(
      await apply("/api/subscription-documents", "SAMEORIGIN"),
      "SAMEORIGIN",
    );
    assert.equal(await apply("/api/subscription-documents", "DENY"), "DENY");
    console.log(
      "Passed: snapshot-before-attachments, immutable daily copies, existing-slot cleanup, deadline cancellation, deferred reporting, multi-account ordering and actual Next response/header precedence. All storage mocked.",
    );
  } finally {
    for (const [key, value] of Object.entries(env))
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
