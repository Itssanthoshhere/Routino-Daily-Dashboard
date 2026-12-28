import { neon } from "@neondatabase/serverless";
import { coreWorkspaceFields } from "@/lib/workspaceProjection";
import { recordDeltaFields, trackerDeltaFields } from "@/lib/workspaceDeltaFields";

export type DeltaScope = "core" | "trackers";
export type DeltaCheckpoint = {
  version: string;
  fields: Record<string, string>;
  records: Record<string, Record<string, string>>;
};
export type WorkspaceDelta = {
  checkpoint: DeltaCheckpoint;
  snapshot?: Record<string, unknown>;
  set?: Record<string, unknown>;
  collections?: Record<string, { items: Record<string, unknown>[]; order: string[] }>;
  unchanged?: boolean;
  updatedAt?: string;
};
const hash = /^[a-f0-9]{64}$/;
export const validDeltaVersion = (value: unknown): value is string =>
  typeof value === "string" && hash.test(value);
export function validDeltaCheckpoint(value: unknown): value is DeltaCheckpoint {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const c = value as DeltaCheckpoint;
  if (
    typeof c.version !== "string" ||
    !hash.test(c.version) ||
    !c.fields ||
    !c.records ||
    typeof c.fields !== "object" ||
    typeof c.records !== "object" ||
    Array.isArray(c.fields) ||
    Array.isArray(c.records)
  )
    return false;
  const entries = Object.entries(c.fields);
  if (
    entries.length > 40 ||
    entries.some(
      ([key, value]) =>
        !/^[A-Za-z]{1,64}(\.[A-Za-z]{1,64})?$/.test(key) ||
        typeof value !== "string" ||
        !hash.test(value),
    )
  )
    return false;
  return Object.entries(c.records).every(
    ([key, rows]) =>
      recordDeltaFields.includes(key) &&
      !!rows &&
      typeof rows === "object" &&
      !Array.isArray(rows) &&
      Object.entries(rows).every(
        ([id, digest]) =>
          id.length > 0 && id.length <= 256 && typeof digest === "string" && hash.test(digest),
      ),
  );
}

/** Cheap wire response for unchanged polls. The database hashes the projection in place. */
export async function checkWorkspaceDeltaVersion(email: string, scope: DeltaScope) {
  if (!process.env.DATABASE_URL) throw new Error("Workspace deltas require PostgreSQL.");
  const sql = neon(process.env.DATABASE_URL);
  const fields = scope === "core" ? [...coreWorkspaceFields] : [...trackerDeltaFields];
  const rows =
    await sql`SELECT encode(sha256(convert_to((p.payload - 'updatedAt')::text,'UTF8')),'hex') AS version,
      p.payload->>'updatedAt' AS "updatedAt"
    FROM routino_workspaces w CROSS JOIN LATERAL (
      SELECT COALESCE(jsonb_object_agg(key,value),'{}'::jsonb) AS payload
      FROM jsonb_each(w.data) WHERE key=ANY(${fields}::text[])
    ) p WHERE w.email=${email.trim().toLowerCase()} LIMIT 1`;
  return rows[0]
    ? { version: rows[0].version as string, updatedAt: rows[0].updatedAt as string | null }
    : null;
}

/** SQL projects and hashes inside Postgres. Only changed records or a snapshot leave the database.
 * Unusual arrays without unique string IDs are treated as whole fields. */
export async function readWorkspaceDelta(
  email: string,
  scope: DeltaScope,
  prior: DeltaCheckpoint | null,
): Promise<WorkspaceDelta | null> {
  if (!process.env.DATABASE_URL) throw new Error("Workspace deltas require PostgreSQL.");
  const sql = neon(process.env.DATABASE_URL);
  const fields = scope === "core" ? [...coreWorkspaceFields] : [...trackerDeltaFields];
  const checkpoint = prior || { version: "", fields: {}, records: {} };
  const rows = await sql`WITH projected AS (
    SELECT (SELECT COALESCE(jsonb_object_agg(key,value),'{}'::jsonb)
      FROM jsonb_each(data) WHERE key=ANY(${fields}::text[])) AS payload
    FROM routino_workspaces WHERE email=${email.trim().toLowerCase()} LIMIT 1
  ), versions AS (
    SELECT payload, encode(sha256(convert_to((payload - 'updatedAt')::text,'UTF8')),'hex') AS version FROM projected
  ), changed AS (
    SELECT * FROM versions WHERE version <> ${checkpoint.version}
  ), expanded AS (
    SELECT key, CASE
      WHEN key='manualTrackerRecords' AND jsonb_typeof(value)='object' THEN value - ARRAY['expenses','readings']::text[]
      WHEN key='airtel' AND jsonb_typeof(value)='object' THEN value - ARRAY['records','planHistory','familyMembers']::text[]
      ELSE value END AS value FROM changed CROSS JOIN LATERAL jsonb_each(payload)
    UNION ALL
    SELECT parent.key || '.' || child.key, child.value
    FROM changed CROSS JOIN LATERAL jsonb_each(payload) parent
    CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(parent.value)='object' THEN parent.value ELSE '{}'::jsonb END) child
    WHERE (parent.key='manualTrackerRecords' AND child.key IN ('expenses','readings'))
       OR (parent.key='airtel' AND child.key IN ('records','planHistory','familyMembers'))
  ), fields AS (
    SELECT key,value,encode(sha256(convert_to(value::text,'UTF8')),'hex') AS hash
    FROM expanded
  ), eligible AS (
    SELECT key FROM fields f WHERE key=ANY(${recordDeltaFields}::text[]) AND jsonb_typeof(value)='array'
      AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(CASE WHEN jsonb_typeof(f.value)='array' THEN f.value ELSE '[]'::jsonb END) x
        WHERE jsonb_typeof(x) IS DISTINCT FROM 'object' OR jsonb_typeof(x->'id') IS DISTINCT FROM 'string'
          OR length(x->>'id') NOT BETWEEN 1 AND 256)
      AND (SELECT count(*)=count(DISTINCT x->>'id') FROM jsonb_array_elements(CASE WHEN jsonb_typeof(f.value)='array' THEN f.value ELSE '[]'::jsonb END) x)
  ), records AS (
    SELECT f.key, x.value, x.ordinality AS position, x.value->>'id' AS id,
      encode(sha256(convert_to(x.value::text,'UTF8')),'hex') AS hash
    FROM fields f JOIN eligible e USING(key)
    CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(f.value)='array' THEN f.value ELSE '[]'::jsonb END) WITH ORDINALITY x(value,ordinality)
  ), record_manifest AS (
    SELECT key, COALESCE((SELECT jsonb_object_agg(id,hash) FROM records r WHERE r.key=e.key),'{}'::jsonb) AS hashes
    FROM eligible e
  ), collection_patch AS (
    SELECT e.key, jsonb_build_object(
      'items',COALESCE((SELECT jsonb_agg(value ORDER BY position) FROM records r WHERE r.key=e.key
        AND (${JSON.stringify(checkpoint.records)}::jsonb -> e.key ->> r.id) IS DISTINCT FROM r.hash),'[]'::jsonb),
      'order',COALESCE((SELECT jsonb_agg(id ORDER BY position) FROM records r WHERE r.key=e.key),'[]'::jsonb)
    ) AS patch FROM eligible e JOIN fields f USING(key)
    WHERE (${JSON.stringify(checkpoint.fields)}::jsonb ->> e.key) IS DISTINCT FROM f.hash
  )
  SELECT version, payload->>'updatedAt' AS "updatedAt",
    version=${checkpoint.version} AS unchanged,
    CASE WHEN ${checkpoint.version}='' THEN payload ELSE NULL END AS snapshot,
    CASE WHEN ${checkpoint.version}<>'' AND version<>${checkpoint.version} THEN jsonb_build_object(
      'checkpoint', jsonb_build_object('version',version,
        'fields',COALESCE((SELECT jsonb_object_agg(key,hash) FROM fields),'{}'::jsonb),
        'records',COALESCE((SELECT jsonb_object_agg(key,hashes) FROM record_manifest),'{}'::jsonb)),
      'set',COALESCE((SELECT jsonb_object_agg(key,value) FROM fields f
        WHERE NOT EXISTS (SELECT 1 FROM eligible e WHERE e.key=f.key)
        AND (${JSON.stringify(checkpoint.fields)}::jsonb ->> f.key) IS DISTINCT FROM f.hash),'{}'::jsonb),
      'collections',COALESCE((SELECT jsonb_object_agg(key,patch) FROM collection_patch),'{}'::jsonb)
    ) ELSE NULL END AS patch,
    CASE WHEN ${checkpoint.version}='' THEN jsonb_build_object('version',version,
      'fields',COALESCE((SELECT jsonb_object_agg(key,hash) FROM fields),'{}'::jsonb),
      'records',COALESCE((SELECT jsonb_object_agg(key,hashes) FROM record_manifest),'{}'::jsonb))
      ELSE NULL END AS initial_checkpoint
  FROM versions`;
  const row = rows[0];
  if (!row) return null;
  if (row.unchanged)
    return {
      checkpoint: checkpoint as DeltaCheckpoint,
      unchanged: true,
      ...(row.updatedAt ? { updatedAt: row.updatedAt } : {}),
    };
  if (row.snapshot)
    return {
      checkpoint: row.initial_checkpoint as DeltaCheckpoint,
      snapshot: row.snapshot as Record<string, unknown>,
      ...(row.updatedAt ? { updatedAt: row.updatedAt } : {}),
    };
  return {
    ...(row.patch as Omit<WorkspaceDelta, "updatedAt">),
    ...(row.updatedAt ? { updatedAt: row.updatedAt } : {}),
  };
}
