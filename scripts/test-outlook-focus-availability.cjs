const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
const cache = {};
let raw = [],
  requested = [],
  linked = { accessToken: "synthetic", expiresAt: Date.now() + 3600000 },
  records = [];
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
      name === "@/lib/google"
        ? {
            googleFetch: async (url) => {
              requested.push(url);
              return Response.json({ items: [] });
            },
          }
        : name === "@/lib/db"
          ? {
              getUserWorkspace: async () => ({ focusRecords: records }),
              getOutlookAccount: async () => linked,
              saveOutlookAccount: async () => {},
            }
          : name.startsWith("@/")
            ? load(name.slice(2) + ".ts")
            : require(name),
    m,
    m.exports,
  );
  return m.exports;
}
(async () => {
  const original = global.fetch;
  try {
    const { fetchOutlookEvents } = load("lib/outlook.ts"),
      { recheckFocus } = load("lib/recheckFocus.ts"),
      { bufferedFocusEvents, defaultFocusPreferences } = load("lib/focusWorkspace.ts"),
      { hasFocusConflict } = load("lib/focusAvailability.ts"),
      { dailyWorkload } = load("lib/workload.ts");
    global.fetch = async (url) => {
      requested.push(String(url));
      return Response.json({ value: raw });
    };
    const start = new Date("2027-02-10T10:00:00Z"),
      end = new Date("2027-02-10T11:00:00Z");
    const event = (showAs, extra = {}) => ({
      id: "example",
      subject: "Synthetic event",
      showAs,
      start: { dateTime: "2027-02-10T10:15:00" },
      end: { dateTime: "2027-02-10T10:45:00" },
      ...extra,
    });
    for (const [state, conflict] of [
      ["free", false],
      ["workingElsewhere", false],
      ["busy", true],
      ["tentative", true],
      ["oof", true],
      ["unknown", true],
      [undefined, true],
    ]) {
      raw = [event(state)];
      const mapped = await fetchOutlookEvents("synthetic", {
        start: start.toISOString(),
        end: end.toISOString(),
      });
      assert.equal(mapped[0].start.dateTime, "2027-02-10T10:15:00Z");
      assert.equal(
        hasFocusConflict(bufferedFocusEvents(mapped, defaultFocusPreferences), start, end, "UTC"),
        conflict,
        state,
      );
    }
    raw = [event("busy", { isCancelled: true })];
    const cancelled = await fetchOutlookEvents("synthetic");
    assert.equal(cancelled[0].status, "cancelled");
    assert.equal(bufferedFocusEvents(cancelled, defaultFocusPreferences).length, 0);
    const prefs = { ...defaultFocusPreferences, bufferMinutes: 15, breakMinutes: 30 };
    records = [prefs];
    raw = [event("busy")];
    assert.equal(await recheckFocus("owner@example.invalid", start, end, "UTC"), false);
    const query = new URL(
      requested.filter((url) => url.startsWith("https://graph.microsoft.com")).at(-1),
    );
    assert.equal(query.searchParams.get("startDateTime"), "2027-02-10T09:30:00.000Z");
    assert.equal(query.searchParams.get("endDateTime"), "2027-02-10T11:15:00.000Z");
    for (const entry of [event("free"), event("busy", { isCancelled: true })]) {
      raw = [entry];
      assert.equal(await recheckFocus("owner@example.invalid", start, end, "UTC"), true);
    }
    // A preceding busy event whose recovery buffer overlaps must still block booking.
    raw = [
      event("busy", {
        start: { dateTime: "2027-02-10T09:00:00Z" },
        end: { dateTime: "2027-02-10T09:45:00Z" },
      }),
    ];
    assert.equal(await recheckFocus("owner@example.invalid", start, end, "UTC"), false);
    raw = [event("free")];
    const free = await fetchOutlookEvents("synthetic");
    const busy = [{ ...free[0], transparency: "opaque" }],
      day = { ...defaultFocusPreferences, start: "00:00", end: "23:59" };
    assert.equal(
      dailyWorkload([], free, day, start).freeMinutes -
        dailyWorkload([], busy, day, start).freeMinutes,
      30,
    );
    console.log(
      "Passed: Outlook free/working-elsewhere/cancelled availability, conservative unknown states, UTC mapping, selected buffered range, adjacent conflicts and daily workload gaps.",
    );
  } finally {
    global.fetch = original;
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
