const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
let email = "one@example.invalid",
  events = new Map(),
  posts = 0,
  rechecks = 0,
  lost = false,
  conflict = false;
const googleFetch = async (url, init) => {
  if (init?.method === "POST") {
    posts++;
    const event = JSON.parse(init.body);
    events.set(event.id, event);
    if (lost) {
      lost = false;
      throw Error("Response lost after Google saved");
    }
    if (conflict) {
      conflict = false;
      return Response.json({}, { status: 409 });
    }
    return Response.json(event);
  }
  const id = url.split("/").pop(),
    event = events.get(id);
  return Response.json(event || {}, { status: event ? 200 : 404 });
};
const m = { exports: {} };
new Function(
  "require",
  "module",
  "exports",
  ts.transpileModule(fs.readFileSync("app/api/calendar/focus/route.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText,
)(
  (name) =>
    name === "next/server"
      ? { NextResponse: Response }
      : name === "@/lib/db"
        ? { getUserWorkspace: async () => null }
        : name === "@/lib/auth"
          ? { auth: async () => ({ user: { email } }) }
          : name === "@/lib/google"
            ? { googleFetch }
            : name === "@/lib/recheckFocus"
              ? {
                  recheckFocus: async () => {
                    rechecks++;
                    return true;
                  },
                }
              : name === "@/lib/reminderTiming"
                ? { focusStartAllowed: () => true }
                : require(name),
  m,
  m.exports,
);
const body = {
  idempotencyKey: "task:example:slot",
  title: "Example",
  start: new Date(Date.now() + 3600000).toISOString(),
  end: new Date(Date.now() + 7200000).toISOString(),
  requireFree: true,
  timeZone: "Asia/Kolkata",
};
const call = (overrides = {}) =>
  m.exports.POST(
    new Request("http://localhost/api/calendar/focus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, ...overrides }),
    }),
  );
(async () => {
  lost = true;
  assert.equal((await call()).status, 502);
  assert.equal(posts, 1);
  const retry = await call();
  assert.equal(retry.status, 200);
  const event = (await retry.json()).event;
  assert.equal(posts, 1);
  assert.equal(rechecks, 1);
  assert.equal((await call()).status, 200);
  assert.equal(posts, 1);
  events.set(event.id, { ...event, status: "cancelled" });
  assert.equal((await call()).status, 409);
  assert.equal((await call({ idempotencyKey: `undo:${event.id}` })).status, 200);
  assert.equal(posts, 2);
  email = "two@example.invalid";
  assert.equal((await call()).status, 200);
  assert.equal(posts, 3);
  conflict = true;
  assert.equal((await call({ idempotencyKey: "concurrent" })).status, 200);
  assert.equal(posts, 4);
  assert.equal((await call({ idempotencyKey: undefined })).status, 400);
  console.log(
    "Passed: lost-response retries, account isolation, concurrent create conflicts, deleted-event protection and separate undo creation.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
