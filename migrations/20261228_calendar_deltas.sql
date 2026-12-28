-- Install transactionally before issuing any checkpoint. Each account's row
-- lock serializes revision allocation through commit.
CREATE TABLE IF NOT EXISTS routino_calendar_sync_state (
 email text PRIMARY KEY REFERENCES routino_calendar_accounts(email) ON DELETE CASCADE,
 epoch uuid NOT NULL DEFAULT gen_random_uuid(),
 revision bigint NOT NULL DEFAULT 0
);
-- statement
CREATE TABLE IF NOT EXISTS routino_calendar_changes (
 email text NOT NULL REFERENCES routino_calendar_sync_state(email) ON DELETE CASCADE,
 revision bigint NOT NULL, kind text NOT NULL CHECK (kind IN ('event','reset')),
 calendar_id text, event_id text,
 PRIMARY KEY(email,revision)
);
-- statement
CREATE OR REPLACE FUNCTION routino_calendar_record_change(p_email text, p_kind text, p_calendar text, p_event text)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE next_revision bigint;
BEGIN
 IF NOT EXISTS (SELECT 1 FROM routino_calendar_accounts WHERE email=p_email) THEN RETURN; END IF;
 INSERT INTO routino_calendar_sync_state(email) VALUES(p_email) ON CONFLICT DO NOTHING;
 UPDATE routino_calendar_sync_state SET revision=revision+1 WHERE email=p_email RETURNING revision INTO next_revision;
 INSERT INTO routino_calendar_changes(email,revision,kind,calendar_id,event_id)
 VALUES(p_email,next_revision,p_kind,p_calendar,p_event);
 IF next_revision % 10000 = 0 THEN
  DELETE FROM routino_calendar_changes WHERE email=p_email AND revision<=next_revision-100000;
 END IF;
END;
$$
-- statement
CREATE OR REPLACE FUNCTION routino_calendar_event_change()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (OLD.email,OLD.calendar_id,OLD.event_id) IS DISTINCT FROM (NEW.email,NEW.calendar_id,NEW.event_id) THEN
   PERFORM routino_calendar_record_change(OLD.email,'reset',NULL,NULL);
   PERFORM routino_calendar_record_change(NEW.email,'reset',NULL,NULL);
  ELSIF OLD.payload IS DISTINCT FROM NEW.payload THEN
   PERFORM routino_calendar_record_change(NEW.email,'event',NEW.calendar_id,NEW.event_id);
  END IF;
 ELSIF TG_OP='DELETE' THEN
  PERFORM routino_calendar_record_change(OLD.email,'event',OLD.calendar_id,OLD.event_id);
 ELSE
  PERFORM routino_calendar_record_change(NEW.email,'event',NEW.calendar_id,NEW.event_id);
 END IF;
 RETURN NULL;
END;
$$
-- statement
CREATE OR REPLACE FUNCTION routino_calendar_source_change()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='UPDATE' THEN
  IF (OLD.email,OLD.calendar_id,OLD.name,OLD.active) IS DISTINCT FROM (NEW.email,NEW.calendar_id,NEW.name,NEW.active) THEN
   PERFORM routino_calendar_record_change(OLD.email,'reset',NULL,NULL);
   IF OLD.email IS DISTINCT FROM NEW.email THEN PERFORM routino_calendar_record_change(NEW.email,'reset',NULL,NULL); END IF;
  END IF;
 ELSIF TG_OP='DELETE' THEN
  PERFORM routino_calendar_record_change(OLD.email,'reset',NULL,NULL);
 ELSE
  PERFORM routino_calendar_record_change(NEW.email,'reset',NULL,NULL);
 END IF;
 RETURN NULL;
END;
$$
-- statement
DROP TRIGGER IF EXISTS routino_calendar_event_delta ON routino_calendar_events;
-- statement
CREATE TRIGGER routino_calendar_event_delta AFTER INSERT OR UPDATE OR DELETE ON routino_calendar_events
FOR EACH ROW EXECUTE FUNCTION routino_calendar_event_change();
-- statement
DROP TRIGGER IF EXISTS routino_calendar_source_delta ON routino_calendar_sources;
-- statement
CREATE TRIGGER routino_calendar_source_delta AFTER INSERT OR UPDATE OR DELETE ON routino_calendar_sources
FOR EACH ROW EXECUTE FUNCTION routino_calendar_source_change();
-- statement
INSERT INTO routino_calendar_sync_state(email) SELECT email FROM routino_calendar_accounts ON CONFLICT DO NOTHING;
