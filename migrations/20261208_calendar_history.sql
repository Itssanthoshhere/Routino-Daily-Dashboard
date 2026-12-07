-- Separate from routino_workspaces: calendar archives never enter workspace save payloads.
CREATE TABLE IF NOT EXISTS routino_calendar_accounts (
 email text PRIMARY KEY, credential text NOT NULL,
 catalog_scan text NOT NULL, catalog_page text,
 catalog_complete boolean NOT NULL DEFAULT false,
 catalog_checked_at timestamptz,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS routino_calendar_sources (
 email text NOT NULL REFERENCES routino_calendar_accounts(email) ON DELETE CASCADE,
 calendar_id text NOT NULL, name text NOT NULL,
 catalog_scan text NOT NULL, active boolean NOT NULL DEFAULT true,
 scan_id text NOT NULL, page_token text, sync_token text,
 complete boolean NOT NULL DEFAULT false, revision integer NOT NULL DEFAULT 0,
 pages integer NOT NULL DEFAULT 0, last_checked_at timestamptz,
 next_due timestamptz NOT NULL DEFAULT now(), error boolean NOT NULL DEFAULT false,
 lease text, lease_until timestamptz,
 PRIMARY KEY(email,calendar_id)
);
CREATE TABLE IF NOT EXISTS routino_calendar_events (
 email text NOT NULL, calendar_id text NOT NULL, event_id text NOT NULL,
 payload jsonb NOT NULL, starts_at timestamptz NOT NULL, scan_id text NOT NULL,
 PRIMARY KEY(email,calendar_id,event_id),
 FOREIGN KEY(email,calendar_id) REFERENCES routino_calendar_sources(email,calendar_id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS routino_calendar_due ON routino_calendar_sources(next_due) WHERE active;
