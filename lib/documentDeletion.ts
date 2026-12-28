import { neon } from "@neondatabase/serverless";
import { ownsDocument } from "@/lib/subscriptionDocuments";

/** Install the guard only when cleanup is used. Every database workspace write, including
 * recovery and legacy callers, must reject references to a file reserved for deletion. */
export async function reserveDocumentDeletion(email: string, paths: string[]) {
  const account = email.trim().toLowerCase();
  const unique = Array.from(new Set(paths));
  if (
    !process.env.DATABASE_URL ||
    !unique.length ||
    unique.length > 100 ||
    unique.some((path) => !ownsDocument(account, path))
  )
    throw new Error("Invalid document cleanup selection.");
  const sql = neon(process.env.DATABASE_URL);
  await sql`CREATE TABLE IF NOT EXISTS routino_document_deletions (
    email TEXT NOT NULL, pathname TEXT NOT NULL, reserved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (email, pathname)
  )`;
  await sql`CREATE OR REPLACE FUNCTION routino_guard_deleted_documents() RETURNS trigger
    LANGUAGE plpgsql AS $$
    BEGIN
      IF EXISTS (SELECT 1 FROM routino_document_deletions d
        WHERE d.email = NEW.email AND strpos(NEW.data::text, to_jsonb(d.pathname)::text) > 0) THEN
        RAISE EXCEPTION 'A referenced document is being removed. Reload before saving.' USING ERRCODE = '23514';
      END IF;
      RETURN NEW;
    END;
    $$`;
  await sql`CREATE OR REPLACE TRIGGER routino_guard_deleted_documents
    BEFORE INSERT OR UPDATE ON routino_workspaces
    FOR EACH ROW EXECUTE FUNCTION routino_guard_deleted_documents()`;
  // The row lock serializes cleanup with every workspace writer. The second statement
  // gets a fresh READ COMMITTED snapshot after waiting for any in-flight save.
  const result = await sql.transaction([
    sql`SELECT email FROM routino_workspaces WHERE email = ${account} FOR UPDATE`,
    sql`INSERT INTO routino_document_deletions (email, pathname)
      SELECT ${account}, selected.path FROM unnest(${unique}::text[]) AS selected(path)
      WHERE EXISTS (SELECT 1 FROM routino_workspaces WHERE email = ${account})
        AND NOT EXISTS (
          SELECT 1 FROM unnest(${unique}::text[]) AS candidate(path)
          WHERE EXISTS (SELECT 1 FROM routino_workspaces w WHERE w.email = ${account} AND strpos(w.data::text, to_jsonb(candidate.path)::text) > 0)
             OR EXISTS (SELECT 1 FROM routino_workspace_backups b WHERE b.email = ${account} AND strpos(b.data::text, to_jsonb(candidate.path)::text) > 0)
        )
      ON CONFLICT (email, pathname) DO UPDATE SET pathname = EXCLUDED.pathname
      RETURNING pathname`,
  ]);
  if (result[1].length !== unique.length)
    throw new Error("File references changed. Review unused files again; nothing was deleted.");
}
