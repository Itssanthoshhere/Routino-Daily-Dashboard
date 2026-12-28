const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
let event,
  workspace = null,
  email = "owner@example.invalid",
  writes = 0;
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
      : name === "@/lib/auth"
        ? { auth: async () => ({ user: { email } }) }
        : name === "@/lib/db"
          ? { getUserWorkspace: async () => workspace }
          : name === "@/lib/google"
            ? {
                googleFetch: async (url, init) => {
                  if (init?.method) {
                    writes++;
                    return init.method === "DELETE"
                      ? new Response(null, { status: 204 })
                      : Response.json(event);
                  }
                  return Response.json(event);
                },
              }
            : name === "@/lib/recheckFocus"
              ? {}
              : name === "@/lib/reminderTiming"
                ? {}
                : require(name),
  m,
  m.exports,
);
const call = (method = "DELETE", id = "example") =>
  m.exports[method](
    new Request("http://localhost/api/calendar/focus", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, start: "2026-12-10T10:00:00Z", end: "2026-12-10T11:00:00Z" }),
    }),
  );
(async () => {
  event = { id: "example", summary: "Focus: Manually created", etag: "v1" };
  assert.equal((await call()).status, 404);
  assert.equal(writes, 0);
  event.extendedProperties = { private: { routinoKind: "focus" } };
  assert.equal((await call("PATCH")).status, 200);
  assert.equal((await call()).status, 200);
  assert.equal(writes, 2);
  delete event.extendedProperties;
  workspace = { customEvents: [{ id: "different", source: "google", summary: "Focus: Legacy" }] };
  assert.equal((await call()).status, 404);
  workspace = { customEvents: [{ id: "example", source: "google", summary: "Focus: Legacy" }] };
  assert.equal((await call("PATCH")).status, 200);
  workspace.customEvents[0].isCustom = true;
  assert.equal((await call()).status, 404);
  workspace = null;
  const id = "routinofocus" + "a".repeat(64);
  event = {
    id,
    summary: "Focus: Retry-safe",
    extendedProperties: { private: { routinoFocusRequest: id } },
  };
  assert.equal((await call("DELETE", id)).status, 200);
  event.status = "cancelled";
  assert.equal((await call("DELETE", id)).status, 404);
  email = null;
  assert.equal((await call()).status, 401);
  console.log(
    "Passed: title-only events cannot be mutated, private markers and recorded legacy bookings retain controls, and cancelled or unauthenticated requests are rejected.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
