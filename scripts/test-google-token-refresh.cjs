const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
let session;
const cache = {};
function load(file) {
  if (cache[file]) return cache[file].exports;
  const m = { exports: {} };
  cache[file] = m;
  new Function(
    "require",
    "module",
    "exports",
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText,
  )(
    (name) =>
      name === "next-auth/jwt"
        ? { getToken: async () => session }
        : name === "next/headers"
          ? { cookies: async () => ({ getAll: () => [] }) }
          : name.startsWith("@/")
            ? load(name.slice(2) + ".ts")
            : require(name),
    m,
    m.exports,
  );
  return m.exports;
}
(async () => {
  const { GoogleTokenRefreshCache } = load("lib/googleTokenRefresh.ts");
  let now = 100000,
    calls = 0;
  const tokens = new GoogleTokenRefreshCache(() => now, 2);
  const refresh = async () => ({ accessToken: `token-${++calls}`, expiresAt: now + 3600000 });
  assert.deepEqual(
    await Promise.all(Array.from({ length: 10 }, () => tokens.get("a", refresh))),
    Array(10).fill("token-1"),
  );
  assert.equal(calls, 1);
  assert.equal(await tokens.get("a", refresh), "token-1");
  now += 3540001;
  assert.equal(await tokens.get("a", refresh), "token-2");
  await tokens.get("b", refresh);
  await tokens.get("c", refresh);
  await tokens.get("a", refresh);
  assert.equal(calls, 5);
  let attempts = 0;
  const fails = () => {
    attempts++;
    throw Error("temporary");
  };
  await assert.rejects(tokens.get("failure", fails));
  await assert.rejects(tokens.get("failure", fails));
  assert.equal(attempts, 2);
  await assert.rejects(tokens.get("invalid", async () => ({ accessToken: "x", expiresAt: NaN })));
  assert.equal(await tokens.get("invalid", refresh), "token-6");
  const { googleFetch } = load("lib/google.ts");
  const originalFetch = global.fetch;
  let refreshes = 0,
    apiCalls = 0,
    fail = false;
  global.fetch = async (url, init) => {
    if (url === "https://oauth2.googleapis.com/token") {
      refreshes++;
      assert.equal(init.cache, "no-store");
      assert.ok(init.signal instanceof AbortSignal);
      return Response.json(
        fail ? { error: "invalid_grant" } : { access_token: `new-${refreshes}`, expires_in: 3600 },
        { status: fail ? 400 : 200 },
      );
    }
    apiCalls++;
    assert.ok(init.signal instanceof AbortSignal);
    assert.equal(init.cache, "no-store");
    assert.equal(new Headers(init.headers).get("X-Example"), "kept");
    return Response.json({ authorization: new Headers(init.headers).get("Authorization") });
  };
  try {
    session = { googleAccessToken: "old", googleRefreshToken: "synthetic-a", googleExpiresAt: 0 };
    const before = JSON.stringify(session);
    const result = await Promise.all(
      Array.from({ length: 8 }, () =>
        googleFetch("https://www.googleapis.com/example", { headers: { "X-Example": "kept" } }),
      ),
    );
    assert.equal(refreshes, 1);
    assert.equal(apiCalls, 8);
    assert.equal((await result[0].json()).authorization, "Bearer new-1");
    await googleFetch("https://www.googleapis.com/example", { headers: { "X-Example": "kept" } });
    assert.equal(refreshes, 1);
    assert.equal(JSON.stringify(session), before);
    session = { googleAccessToken: "old-b", googleRefreshToken: "synthetic-b", googleExpiresAt: 0 };
    assert.equal(
      (
        await (
          await googleFetch("https://www.googleapis.com/example", {
            headers: { "X-Example": "kept" },
          })
        ).json()
      ).authorization,
      "Bearer new-2",
    );
    assert.equal(refreshes, 2);
    session = null;
    await assert.rejects(googleFetch("https://www.googleapis.com/example"));
    assert.equal(apiCalls, 10);
    session = { googleAccessToken: "still-valid", googleExpiresAt: Date.now() / 1000 + 3600 };
    assert.equal(
      (
        await (
          await googleFetch("https://www.googleapis.com/example", {
            headers: { "X-Example": "kept" },
          })
        ).json()
      ).authorization,
      "Bearer still-valid",
    );
    assert.equal(refreshes, 2);
    session = { googleAccessToken: "old-c", googleRefreshToken: "synthetic-c", googleExpiresAt: 0 };
    fail = true;
    await assert.rejects(googleFetch("https://www.googleapis.com/example"));
    fail = false;
    await googleFetch("https://www.googleapis.com/example", { headers: { "X-Example": "kept" } });
    assert.equal(refreshes, 4);

    // Abort a shared refresh, then ensure the same credential can retry instead of retaining a stuck promise.
    const nativeTimeout = AbortSignal.timeout;
    let controllers = [];
    AbortSignal.timeout = () => {
      const c = new AbortController();
      controllers.push(c);
      return c.signal;
    };
    try {
      session = {
        googleAccessToken: "expired",
        googleRefreshToken: "synthetic-timeout",
        googleExpiresAt: 0,
      };
      global.fetch = async (url, init) =>
        new Promise((resolve, reject) =>
          init.signal.addEventListener("abort", () => reject(init.signal.reason), { once: true }),
        );
      const pending = googleFetch("https://www.googleapis.com/example");
      await new Promise((r) => setImmediate(r));
      controllers[0].abort(new Error("synthetic timeout"));
      await assert.rejects(pending, /synthetic timeout/);
      global.fetch = async (url, init) =>
        Response.json(
          url === "https://oauth2.googleapis.com/token"
            ? { access_token: "retried", expires_in: 3600 }
            : { ok: true },
        );
      await googleFetch("https://www.googleapis.com/example");
      const caller = new AbortController();
      caller.abort(new Error("caller cancelled"));
      await assert.rejects(
        googleFetch("https://www.googleapis.com/example", { signal: caller.signal }),
        /caller cancelled/,
      );
    } finally {
      AbortSignal.timeout = nativeTimeout;
    }
  } finally {
    global.fetch = originalFetch;
  }
  console.log(
    "Passed: refresh deduplication, expiry margin, bounded eviction, account isolation, retry after failures, per-call authentication, headers and unchanged session data.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
