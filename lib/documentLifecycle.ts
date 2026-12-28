import { reserveDocumentDeletion } from "@/lib/documentDeletion";
import { neon } from "@neondatabase/serverless";
import { list, del } from "@vercel/blob";
import { documentPrefix, ownsDocument } from "@/lib/subscriptionDocuments";
export function documentReferences(data: unknown): Set<string> {
  const paths = new Set<string>();
  const pending = [data];
  while (pending.length) {
    const item = pending.pop();
    if (typeof item === "string" && item.startsWith("subscription-documents/")) paths.add(item);
    else if (item && typeof item === "object") pending.push(...Object.values(item));
  }
  return paths;
}
/** Conservative retention: retain references from live/recycled records and database backups,
 * plus every file younger than 75 days (longer than the external-backup retention). */
export async function unusedDocuments(email: string) {
  if (!process.env.DATABASE_URL)
    throw new Error("Document retention review requires the workspace database.");
  const sql = neon(process.env.DATABASE_URL);
  const account = email.trim().toLowerCase();
  let cursor: string | undefined;
  const eligible = new Map<string, { pathname: string; size: number; uploadedAt: string }>();
  do {
    const page = await list({ prefix: documentPrefix(account), cursor, limit: 1000 });
    for (const blob of page.blobs)
      if (
        ownsDocument(account, blob.pathname) &&
        blob.uploadedAt.getTime() < Date.now() - 75 * 86400000
      )
        eligible.set(blob.pathname, {
          pathname: blob.pathname,
          size: blob.size,
          uploadedAt: blob.uploadedAt.toISOString(),
        });
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  const paths = Array.from(eligible.keys()),
    referenced = new Set<string>();
  // Use the same conservative serialized-token check as the final deletion reservation.
  // It covers strings at every depth, unknown fields and even ambiguous object-key references.
  // No backup bodies leave Postgres. Missing/unreadable tables still fail closed.
  for (let offset = 0; offset < Math.max(1, paths.length); offset += 1000) {
    const batch = paths.slice(offset, offset + 1000);
    const rows = await sql`SELECT candidate.pathname,
      (EXISTS (SELECT 1 FROM routino_workspaces w WHERE w.email=${account} AND strpos(w.data::text, to_jsonb(candidate.pathname)::text)>0)
       OR EXISTS (SELECT 1 FROM routino_workspace_backups b WHERE b.email=${account} AND strpos(b.data::text, to_jsonb(candidate.pathname)::text)>0)) AS referenced
      FROM unnest(${batch}::text[]) AS candidate(pathname)`;
    const seen = new Set<string>();
    for (const row of rows) {
      if (
        !batch.includes(row.pathname) ||
        seen.has(row.pathname) ||
        typeof row.referenced !== "boolean"
      )
        throw new Error("Document references could not be verified. Nothing was deleted.");
      seen.add(row.pathname);
      if (row.referenced) referenced.add(row.pathname);
    }
    if (seen.size !== batch.length)
      throw new Error("Document references could not be verified. Nothing was deleted.");
  }
  return Array.from(eligible.values()).filter((blob) => !referenced.has(blob.pathname));
}
export async function removeUnusedDocuments(email: string, paths: string[]) {
  const safe = new Set((await unusedDocuments(email)).map((file) => file.pathname));
  if (paths.some((path) => !safe.has(path)))
    throw new Error("File references changed. Review unused files again; nothing was deleted.");
  if (paths.length) {
    await reserveDocumentDeletion(email, paths);
    // Reservations remain even if Blob deletion fails: an ambiguous deletion must
    // never allow a stale device to attach a possibly missing original.
    await del(paths);
  }
  return paths.length;
}
