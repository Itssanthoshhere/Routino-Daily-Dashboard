const fs = require("node:fs");
const { spawnSync } = require("node:child_process");
const socket = process.env.ROUTINO_TEST_CALENDAR_PG_SOCKET;
if (!socket) {
  console.log(
    "Calendar delta PostgreSQL integration skipped. Set a private local test socket to run.",
  );
  process.exit(0);
}
if (!/^\/private\/tmp\/routino-calendar-test\.[A-Za-z0-9]+$/.test(socket)) {
  throw Error("Use a dedicated /private/tmp/routino-calendar-test.* socket.");
}
const port = process.env.ROUTINO_TEST_CALENDAR_PG_PORT || "55491";
if (!/^\d{4,5}$/.test(port)) throw Error("Invalid test port");
const base = fs.readFileSync("migrations/20261208_calendar_history.sql", "utf8");
const delta = fs
  .readFileSync("migrations/20261228_calendar_deltas.sql", "utf8")
  .split("\n-- statement\n")
  .map((s) => s.trim())
  .filter(Boolean)
  .join(";\n");
const sql = `BEGIN;
CREATE SCHEMA routino_calendar_delta_test;
SET LOCAL search_path TO routino_calendar_delta_test, public;
${base}
${delta};
INSERT INTO routino_calendar_accounts(email,credential,catalog_scan) VALUES ('a','synthetic','scan'),('b','synthetic','scan');
INSERT INTO routino_calendar_sources(email,calendar_id,name,catalog_scan,scan_id)
 VALUES ('a','cal','Calendar','scan','scan'),('b','cal','Calendar','scan','scan');
INSERT INTO routino_calendar_events(email,calendar_id,event_id,payload,starts_at,scan_id)
 VALUES ('a','cal','one','{"summary":"First"}',now(),'scan'),('b','cal','one','{"summary":"Other"}',now(),'scan');
UPDATE routino_calendar_events SET scan_id='next' WHERE email='a';
UPDATE routino_calendar_events SET payload='{"summary":"Edited"}' WHERE email='a';
DELETE FROM routino_calendar_events WHERE email='a';
UPDATE routino_calendar_sources SET name='Renamed' WHERE email='a';
DO $$
BEGIN
 IF (SELECT revision FROM routino_calendar_sync_state WHERE email='a') <> 5 THEN RAISE EXCEPTION 'Wrong revision'; END IF;
 IF (SELECT revision FROM routino_calendar_sync_state WHERE email='b') <> 2 THEN RAISE EXCEPTION 'Account isolation failed'; END IF;
 IF (SELECT count(*) FROM routino_calendar_changes WHERE email='a' AND kind='event') <> 3 THEN RAISE EXCEPTION 'Event log failed'; END IF;
 IF (SELECT count(*) FROM routino_calendar_changes WHERE email='a' AND kind='reset') <> 2 THEN RAISE EXCEPTION 'Source reset failed'; END IF;
END;
$$;
SAVEPOINT before_edit;
INSERT INTO routino_calendar_events(email,calendar_id,event_id,payload,starts_at,scan_id)
 VALUES ('a','cal','rolled-back','{}',now(),'scan');
ROLLBACK TO before_edit;
DO $$ BEGIN
 IF (SELECT revision FROM routino_calendar_sync_state WHERE email='a') <> 5 THEN RAISE EXCEPTION 'Rollback advanced revision'; END IF;
END; $$;
DELETE FROM routino_calendar_accounts WHERE email='a';
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM routino_calendar_changes WHERE email='a') THEN RAISE EXCEPTION 'Account cleanup failed'; END IF;
END; $$;
ROLLBACK;
`;
const env = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => !key.startsWith("PG") && key !== "DATABASE_URL"),
);
const result = spawnSync(
  "psql",
  ["-X", "-h", socket, "-p", port, "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-q"],
  { input: sql, encoding: "utf8", env },
);
if (result.status !== 0)
  throw Error(result.stderr || result.error?.message || "Local PostgreSQL test failed");
console.log("Calendar delta PostgreSQL triggers, isolation, rollback and cleanup passed.");
