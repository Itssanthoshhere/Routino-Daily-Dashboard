const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
let sqlError,
  fsError = { code: "ENOENT" },
  calls = [];
const sql = async (strings, ...values) => {
  calls.push(values);
  if (sqlError) throw sqlError;
  return [];
};
const m = { exports: {} };
new Function(
  "require",
  "module",
  "exports",
  ts.transpileModule(fs.readFileSync("lib/db.ts", "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  }).outputText,
)(
  (name) =>
    name === "@neondatabase/serverless"
      ? { neon: () => sql }
      : name === "fs/promises"
        ? {
            unlink: async () => {
              if (fsError) throw fsError;
            },
          }
        : name.startsWith("@/")
          ? {}
          : require(name),
  m,
  m.exports,
);
(async () => {
  const env = { ...process.env },
    fetch = global.fetch;
  try {
    process.env.DATABASE_URL = "synthetic";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    await m.exports.deleteOutlookAccount("Example@Example.invalid");
    assert.equal(calls[0][0], "example@example.invalid");
    sqlError = Error("database offline");
    await assert.rejects(m.exports.deleteOutlookAccount("x@example.invalid"), /confirm Outlook/);
    sqlError = { code: "42P01" };
    await m.exports.deleteOutlookAccount("x@example.invalid");
    sqlError = null;
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.invalid";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test";
    for (const body of [{ result: 0 }, { result: 1 }]) {
      global.fetch = async () => Response.json(body);
      await m.exports.deleteOutlookAccount("x@example.invalid");
    }
    for (const body of [{ error: "denied" }, { result: "OK" }, {}]) {
      global.fetch = async () => Response.json(body);
      await assert.rejects(m.exports.deleteOutlookAccount("x@example.invalid"));
    }
    global.fetch = async () => Response.json({ result: 1 }, { status: 500 });
    await assert.rejects(m.exports.deleteOutlookAccount("x@example.invalid"));
    global.fetch = async () => {
      throw Error("offline");
    };
    await assert.rejects(m.exports.deleteOutlookAccount("x@example.invalid"));
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    fsError = { code: "EACCES" };
    await assert.rejects(m.exports.deleteOutlookAccount("x@example.invalid"));
    console.log(
      "Passed: Outlook disconnect confirms deletion, tolerates absent records and rejects database, Redis and filesystem failures.",
    );
  } finally {
    process.env = env;
    global.fetch = fetch;
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
