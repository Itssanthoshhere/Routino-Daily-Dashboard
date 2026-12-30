const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript"),
  { Readable } = require("node:stream"),
  { EventEmitter } = require("node:events");
function loader(stubs = {}) {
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
          esModuleInterop: true,
        },
      }).outputText,
    )(
      (name) =>
        name in stubs
          ? stubs[name]
          : name.startsWith("@/")
            ? load(name.slice(2) + ".ts")
            : require(name),
      m,
      m.exports,
    );
    return m.exports;
  };
}
(async () => {
  let dnsCalls = 0,
    addresses = ["93.184.216.34"],
    replies = [],
    calls = [];
  const transport = {
    request: (url, options, callback) => {
      calls.push({ url: url.href, options });
      const request = new EventEmitter();
      request.end = () =>
        queueMicrotask(() => {
          const data = replies.shift() || {};
          const response = Readable.from([
            data.html || "<title>Example &amp; reference</title></head>",
          ]);
          response.statusCode = data.status || 200;
          response.headers = { "content-type": "text/html", ...data.headers };
          callback(response);
        });
      return request;
    },
  };
  const load = loader({
    "node:dns/promises": {
      resolve4: async (host) => {
        dnsCalls++;
        return typeof addresses === "function" ? addresses(host) : addresses;
      },
    },
    "node:http": transport,
    "node:https": transport,
  });
  const {
    titleLookupUrl: url,
    publicTitleAddress: publicIP,
    extractPageTitle: extract,
    lookupPageTitle: lookup,
  } = load("lib/linkTitle.ts");
  for (const value of [
    "http://localhost/x",
    "http://127.0.0.1",
    "http://2130706433",
    "http://0x7f000001",
    "http://[::1]",
    "https://user:secret@site.example",
    "https://site.example:444",
    "file:///etc/passwd",
    "https://metadata.google.internal/latest",
  ])
    assert.equal(url(value), null, value);
  for (const value of [
    "0.0.0.0",
    "10.1.2.3",
    "127.0.0.1",
    "100.64.0.1",
    "169.254.169.254",
    "168.63.129.16",
    "172.31.2.3",
    "192.168.1.1",
    "192.0.2.1",
    "198.18.0.1",
    "198.51.100.1",
    "203.0.113.1",
    "224.0.0.1",
    "::1",
  ])
    assert.equal(publicIP(value), false, value);
  assert(publicIP("93.184.216.34"));
  assert.equal(
    extract(
      '<title>Fallback</title><meta content="Public &amp; useful &#x1F600;" property="og:title">',
    ),
    "Public & useful 😀",
  );
  assert.equal(
    extract("<script><title>Bad</title></script><title>Good title</title>"),
    "Good title",
  );
  assert.equal(extract("<title>Instagram</title>"), null);
  assert.equal(extract("<title>Title</title>").length, 5);
  assert.equal(await lookup("https://site.example/article"), "Example & reference");
  assert.equal(dnsCalls, 1);
  let pinned;
  calls[0].options.lookup("site.example", {}, (err, ip, family) => {
    pinned = { ip, family };
  });
  assert.deepEqual(pinned, { ip: "93.184.216.34", family: 4 });
  assert.equal(calls[0].options.headers.Cookie, undefined);
  assert.equal(calls[0].options.headers.Authorization, undefined);
  calls = [];
  addresses = ["93.184.216.34", "127.0.0.1"];
  assert.equal(await lookup("https://site.example"), null);
  assert.equal(calls.length, 0);
  addresses = ["93.184.216.34"];
  replies = [{ status: 302, headers: { location: "http://127.0.0.1/private" } }];
  assert.equal(await lookup("https://site.example"), null);
  assert.equal(calls.length, 1);
  calls = [];
  addresses = (host) => (host === "site.example" ? ["93.184.216.34"] : ["169.254.169.254"]);
  replies = [{ status: 302, headers: { location: "https://redirect.example/private" } }];
  assert.equal(await lookup("https://site.example"), null);
  assert.equal(calls.length, 1);
  addresses = ["93.184.216.34"];
  calls = [];
  replies = [
    { status: 302, headers: { location: "/again" } },
    { status: 302, headers: { location: "/again" } },
    { status: 302, headers: { location: "/again" } },
    { status: 302, headers: { location: "/again" } },
  ];
  assert.equal(await lookup("https://site.example"), null);
  assert.equal(calls.length, 4);
  calls = [];
  replies = [{ headers: { "content-type": "application/pdf" } }];
  assert.equal(await lookup("https://site.example"), null);
  let email = null,
    lookups = 0;
  const route = loader({
    "@/lib/auth": { auth: async () => ({ user: { email } }) },
    "@/lib/linkTitle": {
      lookupPageTitle: async () => {
        lookups++;
        return "Suggested public title";
      },
    },
  })("app/api/link-title/route.ts");
  const request = (body, origin) =>
    new Request("https://routino.example/api/link-title", {
      method: "POST",
      headers: { "content-type": "application/json", ...(origin ? { origin } : {}) },
      body: JSON.stringify(body),
    });
  assert.equal((await route.POST(request({ url: "https://site.example" }))).status, 401);
  assert.equal(lookups, 0);
  email = "demo@example.test";
  assert.equal(
    (await route.POST(request({ url: "https://site.example" }, "https://evil.example"))).status,
    403,
  );
  assert.equal((await route.POST(request({ url: "x".repeat(9000) }))).status, 413);
  assert.equal(
    (await (await route.POST(request({ url: "https://site.example" }))).json()).title,
    "Suggested public title",
  );
  email = "rate-test@example.test";
  for (let i = 0; i < 20; i++)
    assert.equal((await route.POST(request({ url: "https://site.example" }))).status, 200);
  assert.equal((await route.POST(request({ url: "https://site.example" }))).status, 429);
  const savedRedis = [
    process.env.UPSTASH_REDIS_REST_URL,
    process.env.UPSTASH_REDIS_REST_TOKEN,
    process.env.KV_REST_API_URL,
    process.env.KV_REST_API_TOKEN,
  ];
  const savedFetch = global.fetch;
  try {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "synthetic-token";
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    global.fetch = async () => {
      throw new Error("synthetic Redis outage");
    };
    email = "unavailable-rate@example.test";
    const callsBeforeUnavailable = lookups;
    const unavailable = await route.POST(request({ url: "https://site.example" }));
    assert.equal(unavailable.status, 503);
    assert.equal((await unavailable.json()).title, null);
    assert.equal(lookups, callsBeforeUnavailable);
  } finally {
    global.fetch = savedFetch;
    for (const [key, value] of [
      ["UPSTASH_REDIS_REST_URL", savedRedis[0]],
      ["UPSTASH_REDIS_REST_TOKEN", savedRedis[1]],
      ["KV_REST_API_URL", savedRedis[2]],
      ["KV_REST_API_TOKEN", savedRedis[3]],
    ]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
  const originalTimer = global.setTimeout;
  try {
    addresses = () => new Promise(() => {});
    global.setTimeout = (fn, delay, ...args) =>
      originalTimer(fn, delay === 4500 ? 1 : delay, ...args);
    assert.equal(await lookup("https://site.example"), null);
  } finally {
    global.setTimeout = originalTimer;
  }
  console.log(
    "Passed: title parsing, DNS pinning, private-IP/mixed-DNS rejection, guarded redirects, non-HTML rejection, authentication, origin and request size limits.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
