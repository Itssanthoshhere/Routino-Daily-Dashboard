const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  ts = require("typescript");
let concurrentReference = false,
  guard = false,
  reserved = new Set(),
  transactionCalls = 0,
  sqlStatements = [];
// Lazy query values model the transaction's fresh snapshot after acquiring the row lock.
function sql(parts, ...values) {
  const text = parts.join("?");
  sqlStatements.push(text);
  return {
    then(resolve, reject) {
      return Promise.resolve()
        .then(() => {
          if (text.includes("CREATE OR REPLACE TRIGGER")) guard = true;
          return [];
        })
        .then(resolve, reject);
    },
    text,
    values,
  };
}
sql.transaction = async (queries) => {
  transactionCalls++;
  assert.ok(guard);
  assert.match(queries[0].text, /FOR UPDATE/);
  assert.match(queries[1].text, /routino_workspace_backups/);
  if (concurrentReference) return [[{ email: "owner@example.test" }], []];
  const paths = queries[1].values.find(Array.isArray);
  for (const path of paths) reserved.add(path);
  return [[{ email: "owner@example.test" }], paths.map((pathname) => ({ pathname }))];
};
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
      name === "@neondatabase/serverless"
        ? { neon: () => sql }
        : name.startsWith("@/")
          ? load(name.slice(2) + ".ts")
          : require(name),
    m,
    m.exports,
  );
  return m.exports;
}
(async () => {
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "synthetic-only";
  try {
    const { documentPath } = load("lib/subscriptionDocuments.ts"),
      { reserveDocumentDeletion } = load("lib/documentDeletion.ts");
    const email = "owner@example.test",
      path = documentPath(email);
    concurrentReference = true;
    await assert.rejects(reserveDocumentDeletion(email, [path]), /references changed/);
    assert.equal(reserved.size, 0);
    concurrentReference = false;
    await reserveDocumentDeletion(email, [path]);
    assert.ok(reserved.has(path));
    await reserveDocumentDeletion(email, [path]);
    await assert.rejects(
      reserveDocumentDeletion(email, [documentPath("other@example.test")]),
      /Invalid/,
    );
    assert.equal(transactionCalls, 3);
    const fn = sqlStatements.find((s) => s.includes("RETURNS trigger"));
    assert.match(fn, /d.email = NEW.email/);
    assert.match(fn, /NEW.data::text/);
    assert.match(fn, /23514/);
    console.log(
      "Passed: cleanup reservation rechecks after locking, rejects racing references, isolates accounts and remains retryable.",
    );
  } finally {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
