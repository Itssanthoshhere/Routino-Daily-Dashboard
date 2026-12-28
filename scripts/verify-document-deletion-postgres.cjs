// Isolated PostgreSQL integration check. Never reads DATABASE_URL or uses a connected account.
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  { spawnSync, spawn } = require("node:child_process"),
  ts = require("typescript");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "routino-cleanup-test-")),
  data = path.join(root, "data");
const commands = [];
const quote = (v) =>
  Array.isArray(v)
    ? `ARRAY[${v.map(quote).join(",")}]`
    : "'" + String(v).replaceAll("'", "''") + "'";
const sql = (parts, ...values) => {
  let text = parts[0];
  values.forEach((v, i) => (text += quote(v) + parts[i + 1]));
  commands.push(text);
  return Promise.resolve([]);
};
sql.transaction = async () => [[], [{ pathname: "synthetic" }]];
const m = { exports: {} },
  account = "owner@example.invalid",
  doc = "subscription-documents/" + "a".repeat(64) + "/" + "b".repeat(36);
new Function(
  "require",
  "module",
  "exports",
  ts.transpileModule(fs.readFileSync("lib/documentDeletion.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText,
)(
  (name) =>
    name === "@neondatabase/serverless" ? { neon: () => sql } : { ownsDocument: () => true },
  m,
  m.exports,
);
let started = false;
function command(binary, args, input) {
  const r = spawnSync(binary, args, { input, encoding: "utf8", timeout: 20000 });
  if (r.status !== 0) throw Error(`${binary}: ${r.stderr || r.stdout}`);
  return r.stdout;
}
const args = [
  "-h",
  root,
  "-p",
  "55439",
  "-U",
  "routino_test",
  "-d",
  "postgres",
  "-v",
  "ON_ERROR_STOP=1",
  "-At",
];
const query = (text) => command("psql", args, text);
(async () => {
  const prior = process.env.DATABASE_URL;
  process.env.DATABASE_URL = "mock";
  try {
    await m.exports.reserveDocumentDeletion(account, [doc]);
  } finally {
    if (prior === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = prior;
  }
  try {
    command("initdb", ["-D", data, "-U", "routino_test", "-A", "trust", "--no-locale"]);
    command("pg_ctl", [
      "-D",
      data,
      "-l",
      path.join(root, "postgres.log"),
      "-o",
      `-k ${root} -h '' -p 55439`,
      "-w",
      "start",
    ]);
    started = true;
    query(
      `CREATE TABLE routino_workspaces(email text primary key,data jsonb); CREATE TABLE routino_workspace_backups(email text,data jsonb); INSERT INTO routino_workspaces VALUES (${quote(account)},'{}');`,
    );
    query(commands.slice(0, 3).join(";") + ";");
    // A save that wins before reservation must leave zero reserved paths.
    query(
      `UPDATE routino_workspaces SET data=${quote(JSON.stringify({ documents: [{ pathname: doc }] }))}::jsonb;`,
    );
    assert.equal(
      query("BEGIN;" + commands.slice(3).join(";") + ";COMMIT;").trim(),
      "BEGIN\n" + account + "\nINSERT 0 0\nCOMMIT",
    );
    query(`UPDATE routino_workspaces SET data='{}';`);
    // Hold the reservation transaction open while a stale writer attempts to reattach.
    const worker = spawn("psql", args, { stdio: ["pipe", "pipe", "pipe"] });
    let out = "",
      err = "";
    worker.stdout.on("data", (b) => (out += b));
    worker.stderr.on("data", (b) => (err += b));
    worker.stdin.end("BEGIN;" + commands.slice(3).join(";") + ";SELECT pg_sleep(1);COMMIT;");
    await new Promise((resolve, reject) => {
      const until = Date.now() + 10000;
      const poll = () => {
        if (out.includes(doc)) return resolve();
        if (Date.now() > until) return reject(Error("Reservation was not acquired: " + err));
        setTimeout(poll, 20);
      };
      poll();
    });
    const stale = query(
      `DO $$ BEGIN BEGIN UPDATE routino_workspaces SET data=${quote(JSON.stringify({ documents: [{ pathname: doc }] }))}::jsonb WHERE email=${quote(account)}; RAISE EXCEPTION 'guard did not reject'; EXCEPTION WHEN check_violation THEN RAISE NOTICE 'stale reference blocked'; END; END $$;`,
    );
    await new Promise((resolve, reject) =>
      worker.on("close", (code) => (code === 0 ? resolve() : reject(Error(err)))),
    );
    assert.match(stale, /DO/);
    assert.equal(
      query(`SELECT data::text FROM routino_workspaces WHERE email=${quote(account)};`).trim(),
      "{}",
    );
    // A reservation for one account must not block another account's document text.
    query(
      `INSERT INTO routino_workspaces VALUES ('other@example.invalid',${quote(JSON.stringify({ example: doc }))}::jsonb);`,
    );
    console.log(
      "Passed on isolated PostgreSQL: valid SQL, save-before-cleanup protection, cleanup-before-stale-save blocking, unchanged live data and account isolation.",
    );
  } finally {
    if (started) command("pg_ctl", ["-D", data, "-m", "immediate", "-w", "stop"]);
    fs.rmSync(root, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
