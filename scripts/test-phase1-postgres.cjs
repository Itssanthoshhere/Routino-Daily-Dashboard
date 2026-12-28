// Opt-in, disposable localhost fixtures only. Never use DATABASE_URL or application credentials.
const assert = require("node:assert/strict"),
  { spawnSync } = require("node:child_process");
const { loader } = require("./helpers/phase1-fixtures.cjs");
const socket = process.env.ROUTINO_TEST_PG_SOCKET;
if (!socket) {
  console.log(
    "Skipped opt-in local PostgreSQL proof (set ROUTINO_TEST_PG_SOCKET to the disposable phase1 socket).",
  );
  process.exit(0);
}
if (socket !== "/private/tmp/routino-phase1-pg-socket")
  throw Error("Only the explicitly isolated fixture socket is allowed.");
const literal = (v) =>
  v === null
    ? "NULL"
    : Array.isArray(v)
      ? `ARRAY[${v.map(literal).join(",")}]::text[]`
      : `'${String(v).replace(/'/g, "''")}'`;
const execute = (sql) => {
  const r = spawnSync(
    "psql",
    ["-X", "-qAt", "-h", socket, "-p", "55489", "-d", "postgres", "-v", "ON_ERROR_STOP=1"],
    {
      input: sql,
      encoding: "utf8",
      env: { PATH: process.env.PATH, HOME: process.env.HOME, LANG: "C.UTF-8" },
    },
  );
  if (r.error) throw r.error;
  return r;
};
(async () => {
  const email = "owner@example.test",
    prefix = `subscription-documents/${email}/`,
    special = [
      `${prefix}quote'"`,
      `${prefix}slash\\and\nnewline`,
      `${prefix}தமிழ்/文件`,
      `${prefix}unknown`,
      `${prefix}key-only`,
      `${prefix}foreign-only`,
      `${prefix}unused`,
    ];
  const live = {
      nested: [null, 0, false, { deeper: [[special[0], special[1], special[2]]] }],
      opaque: "not a reference",
    },
    backup = { arbitrary: { newUnknownShape: [special[3]] }, [special[4]]: true };
  let query = "";
  const sql = async (parts, ...values) => {
    query = parts.reduce(
      (out, p, i) => out + p + (i < values.length ? literal(values[i]) : ""),
      "",
    );
    return values.find(Array.isArray).map((pathname) => ({ pathname, referenced: false }));
  };
  const env = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "synthetic-only";
  try {
    const module = loader({
      "@neondatabase/serverless": { neon: () => sql },
      "@vercel/blob": {
        list: async () => ({
          blobs: special.map((pathname) => ({
            pathname,
            size: 1,
            uploadedAt: new Date("2000-01-01"),
          })),
          hasMore: false,
        }),
      },
      "@/lib/documentDeletion": {},
      "@/lib/subscriptionDocuments": {
        documentPrefix: () => prefix,
        ownsDocument: (_, p) => p.startsWith(prefix),
      },
    })("lib/documentLifecycle.ts");
    await module.unusedDocuments(email);
    const setup = `BEGIN; CREATE TEMP TABLE routino_workspaces(email text,data jsonb); CREATE TEMP TABLE routino_workspace_backups(email text,data jsonb); INSERT INTO routino_workspaces VALUES(${literal(email)},${literal(JSON.stringify(live))}::jsonb),('foreign@example.test',${literal(JSON.stringify({ ref: special[5] }))}::jsonb); INSERT INTO routino_workspace_backups VALUES(${literal(email)},${literal(JSON.stringify(backup))}::jsonb);`;
    const response = execute(setup + `SELECT json_agg(result) FROM (${query}) result;ROLLBACK;`);
    assert.equal(response.status, 0, response.stderr);
    const rows = JSON.parse(response.stdout.trim());
    assert.deepEqual(
      rows.filter((r) => r.referenced).map((r) => r.pathname),
      special.slice(0, 5),
    );
    for (const path of module.documentReferences([live, backup]))
      assert(rows.some((r) => r.pathname === path && r.referenced));
    const missing = execute(setup + `DROP TABLE routino_workspace_backups;${query};ROLLBACK;`);
    assert.notEqual(missing.status, 0);
    assert.match(missing.stderr, /does not exist/);
    const captured = [];
    const db = loader({
      "@neondatabase/serverless": {
        neon:
          () =>
          async (parts, ...values) => {
            captured.push(
              parts.reduce(
                (out, p, i) => out + p + (i < values.length ? literal(values[i]) : ""),
                "",
              ),
            );
            return [{ version: "v", unchanged: false, data: {} }];
          },
      },
      "@/lib/recycleBinStore": {},
      "@/lib/workspaceBackups": {},
    })("lib/db.ts");
    await db.getWorkspaceForSync(email, null, "core");
    const content = {
      tasks: [{ id: "task", title: "Original" }],
      notes: [{ id: "note", content: "opaque" }],
      coreRevision: 1,
      trackerRevision: 1,
      updatedAt: "before",
    };
    const coreSetup = `BEGIN; CREATE TEMP TABLE routino_workspaces(email text,data jsonb); INSERT INTO routino_workspaces VALUES(${literal(email)},${literal(JSON.stringify(content))}::jsonb);`;
    const coreRows = (sql) => {
      const result = execute(coreSetup + sql + "ROLLBACK;");
      assert.equal(result.status, 0, result.stderr);
      return result.stdout
        .trim()
        .split("\n")
        .filter(Boolean)
        .map((line) => JSON.parse(line));
    };
    const queryRows = (query) => `SELECT row_to_json(result) FROM (${query}) result;`;
    const initial = coreRows(queryRows(captured[0]))[0];
    assert.equal(initial.unchanged, false);
    const accountHash = require("node:crypto")
        .createHash("sha256")
        .update(email)
        .digest("hex")
        .slice(0, 16),
      token = `W/"rw-${accountHash}-${Buffer.from("core-v2:" + initial.version).toString("base64url")}"`;
    await db.getWorkspaceForSync(email, token, "core");
    const conditional = captured[1];
    let actual = coreRows(
      `UPDATE routino_workspaces SET data=data || '{"trackerRevision":2,"updatedAt":"after"}'::jsonb;` +
        queryRows(conditional),
    )[0];
    assert.equal(actual.unchanged, true);
    assert.equal(actual.data, null);
    assert.equal(actual.updatedAt, "after");
    actual = coreRows(
      `UPDATE routino_workspaces SET data=jsonb_set(data,'{notes}','[]'::jsonb);` +
        queryRows(conditional),
    )[0];
    assert.equal(actual.unchanged, false);
    assert.deepEqual(actual.data.notes, []);
    actual = coreRows(
      `UPDATE routino_workspaces SET data=jsonb_set(data,'{tasks,0,title}','"Direct edit"'::jsonb);` +
        queryRows(conditional),
    )[0];
    assert.equal(actual.unchanged, false);
    assert.equal(actual.data.tasks[0].title, "Direct edit");
    const foreign = execute(
      `BEGIN; CREATE TEMP TABLE routino_workspaces(email text,data jsonb); INSERT INTO routino_workspaces VALUES('foreign@example.test',${literal(JSON.stringify(content))}::jsonb);` +
        queryRows(conditional) +
        "ROLLBACK;",
    );
    assert.equal(foreign.status, 0, foreign.stderr);
    assert.equal(foreign.stdout.trim(), "");
    console.log(
      "Passed actual core fingerprint SQL: tracker-only changes preserve content tag and refresh timestamp; direct edits without revision increments, deletion/reset, and account isolation are detected. Temporary tables only.",
    );
    console.log(
      "Passed local PostgreSQL 18 proof: actual parameterized retention SQL preserves recursive/unknown strings, quotes, escapes, newlines, Unicode, ambiguous keys and account isolation; missing backup table fails closed. Only temporary fixture tables were created.",
    );
  } finally {
    env === undefined ? delete process.env.DATABASE_URL : (process.env.DATABASE_URL = env);
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
