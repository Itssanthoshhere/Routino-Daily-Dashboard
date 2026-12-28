const fs = require("node:fs"),
  ts = require("typescript");
function loader(mocks = {}, sources = {}) {
  const cache = {};
  return function load(file) {
    if (cache[file]) return cache[file].exports;
    const m = { exports: {} };
    cache[file] = m;
    new Function(
      "require",
      "module",
      "exports",
      ts.transpileModule(sources[file] ?? fs.readFileSync(file, "utf8"), {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2020,
          esModuleInterop: true,
        },
      }).outputText,
    )(
      (name) =>
        Object.prototype.hasOwnProperty.call(mocks, name)
          ? mocks[name]
          : name.startsWith("@/")
            ? load(name.slice(2) + ".ts")
            : require(name),
      m,
      m.exports,
    );
    return m.exports;
  };
}
const bytes = (rows) => Buffer.byteLength(JSON.stringify(rows), "utf8");
function fixture() {
  const email = "phase1@example.test",
    document = (id) => ({
      id,
      name: `Receipt ${id}`,
      pathname: `subscription-documents/synthetic/${id}`,
      uploadedAt: "2026-01-01T00:00:00Z",
      size: 123,
    });
  const shared = document("shared"),
    external = {
      id: "external",
      name: "External",
      url: "https://example.invalid/receipt",
      uploadedAt: "2026-01-02T00:00:00Z",
    };
  const data = {
    coreRevision: 4,
    trackerRevision: 2,
    updatedAt: "2026-12-09T10:00:00Z",
    tasks: [{ id: "t", title: "Task", checked: false, documents: [shared, document("task")] }],
    notes: [{ id: "n", title: "", content: "opaque ".repeat(8192) }],
    habits: [{ id: "h" }, { id: "h" }],
    quickLinks: [],
    customEvents: [],
    workspacePreferences: [{ id: "display", textSize: "standard" }],
    subscriptions: [
      {
        id: "s",
        name: "Service",
        category: "Tools",
        status: "active",
        cycle: "unknown",
        documents: [shared, external],
      },
    ],
    assetDocuments: { "asset-key": [document("asset")] },
    assetRecords: {
      "asset-key": {
        services: [
          {
            id: "service",
            title: "Repair",
            provider: "Shop",
            date: "2026-01-01",
            documents: [document("service")],
          },
        ],
        claims: [
          {
            id: "claim",
            title: "Claim",
            contact: "Shop",
            reference: "123",
            documents: [document("claim")],
          },
        ],
      },
    },
    manualTrackerRecords: { syntheticArchive: "x".repeat(512 * 1024) },
    futureField: { preserve: "z".repeat(256 * 1024) },
  };
  const backups = Array.from({ length: 4 }, (_, i) => ({
    data: {
      ...data,
      futureField: {
        ...data.futureField,
        nested: [{ anyUnknownField: document(`backup-${i}`).pathname }],
      },
    },
  }));
  return { email, data, backups };
}
module.exports = { loader, bytes, fixture };
