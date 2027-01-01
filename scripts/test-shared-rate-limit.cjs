const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");

function loadRateLimit() {
  const loadedModule = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync("lib/sharedRateLimit.ts", "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  new Function("require", "module", "exports", source)(require, loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

async function main() {
  const oldUrl = process.env.UPSTASH_REDIS_REST_URL;
  const oldToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const oldKvUrl = process.env.KV_REST_API_URL;
  const oldKvToken = process.env.KV_REST_API_TOKEN;
  const oldNodeEnv = process.env.NODE_ENV;
  const originalFetch = global.fetch;
  try {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;

    process.env.NODE_ENV = "production";

    const local = loadRateLimit();
    assert.equal(
      await local.consumeAccountRateLimit("production-fallback", "owner@example.test", 1),
      true,
    );
    assert.equal(
      await local.consumeAccountRateLimit("production-fallback", "owner@example.test", 1),
      false,
    );
    assert.equal(await local.consumeAccountRateLimit("local-test", "Owner@Example.test", 2), true);
    assert.equal(await local.consumeAccountRateLimit("local-test", "owner@example.test", 2), true);
    assert.equal(await local.consumeAccountRateLimit("local-test", "owner@example.test", 2), false);
    assert.equal(await local.consumeAccountRateLimit("local-test", "other@example.test", 2), true);

    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "synthetic-token";
    const counts = new Map();
    const requests = [];
    global.fetch = async (url, options) => {
      const command = JSON.parse(options.body);
      requests.push({ url, options, command });
      assert.equal(command[0], "EVAL");
      assert.match(command[1], /INCR/);
      assert.match(command[1], /PEXPIRE/);
      assert.equal(command[4], "60000");
      const count = (counts.get(command[3]) || 0) + 1;
      counts.set(command[3], count);
      return new Response(JSON.stringify({ result: count }), { status: 200 });
    };
    const firstInstance = loadRateLimit();
    const secondInstance = loadRateLimit();
    assert.equal(
      await firstInstance.consumeAccountRateLimit("link-title", "Owner@Example.test", 2),
      true,
    );
    assert.equal(
      await secondInstance.consumeAccountRateLimit("link-title", "owner@example.test", 2),
      true,
    );
    assert.equal(
      await firstInstance.consumeAccountRateLimit("link-title", "owner@example.test", 2),
      false,
    );
    assert.equal(
      await secondInstance.consumeAccountRateLimit("link-title", "other@example.test", 2),
      true,
    );
    assert.equal(requests[0].url, "https://redis.example.test");
    assert.equal(requests[0].options.headers.Authorization, "Bearer synthetic-token");
    assert.notEqual(requests[0].command[3], requests[3].command[3]);
    assert(!requests[0].command[3].includes("owner@example.test"));

    global.fetch = async () => {
      throw new Error("synthetic Redis outage");
    };
    await assert.rejects(
      firstInstance.consumeAccountRateLimit("link-title", "outage@example.test"),
      /synthetic Redis outage/,
    );
    global.fetch = async () => new Response("{}", { status: 503 });
    await assert.rejects(
      firstInstance.consumeAccountRateLimit("link-title", "http-error@example.test"),
      /unavailable/,
    );
    global.fetch = async () =>
      new Response(JSON.stringify({ error: "invalid command" }), { status: 200 });
    await assert.rejects(
      firstInstance.consumeAccountRateLimit("link-title", "bad-response@example.test"),
      /invalid response/,
    );

    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    await assert.rejects(
      firstInstance.consumeAccountRateLimit("link-title", "misconfigured@example.test"),
      /misconfigured/,
    );
    console.log(
      "Passed: normalized account buckets, production local fallback without Redis, shared atomic limits, expiry, redacted keys and fail-closed configured-backend errors.",
    );
  } finally {
    global.fetch = originalFetch;
    for (const [key, value] of [
      ["UPSTASH_REDIS_REST_URL", oldUrl],
      ["UPSTASH_REDIS_REST_TOKEN", oldToken],
      ["KV_REST_API_URL", oldKvUrl],
      ["KV_REST_API_TOKEN", oldKvToken],
      ["NODE_ENV", oldNodeEnv],
    ]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
