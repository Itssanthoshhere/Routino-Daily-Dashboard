import type { DeltaCheckpoint, DeltaScope, WorkspaceDelta } from "@/lib/workspaceDelta";
import { nestedDeltaFields } from "@/lib/workspaceDeltaFields";
import {
  estimateResponseBytes,
  recordSyncActivity,
  type SyncActivityKind,
} from "@/lib/syncActivity";

async function recordCoreResponse(account: string, response: Response, kind: SyncActivityKind) {
  try {
    if (typeof localStorage === "undefined") return;
    recordSyncActivity(localStorage, account, {
      at: new Date().toISOString(),
      kind,
      responseBytes: await estimateResponseBytes(response),
    });
  } catch {
    // Activity history is optional and must never affect workspace synchronization.
  }
}

function flattenWorkspace(data: Record<string, unknown>) {
  const flat = { ...data };
  for (const [parent, children] of Object.entries(nestedDeltaFields)) {
    const value = data[parent];
    if (!value || typeof value !== "object" || Array.isArray(value)) continue;
    const base = { ...(value as Record<string, unknown>) };
    for (const child of children)
      if (Object.prototype.hasOwnProperty.call(base, child)) {
        flat[`${parent}.${child}`] = base[child];
        delete base[child];
      }
    flat[parent] = base;
  }
  return flat;
}
function unflattenWorkspace(flat: Record<string, unknown>) {
  const data = { ...flat };
  for (const [parent, children] of Object.entries(nestedDeltaFields)) {
    for (const child of children) {
      const key = `${parent}.${child}`;
      if (!Object.prototype.hasOwnProperty.call(data, key)) continue;
      const base = data[parent];
      if (!base || typeof base !== "object" || Array.isArray(base))
        throw new Error("Incomplete workspace delta.");
      data[parent] = { ...(base as Record<string, unknown>), [child]: data[key] };
      delete data[key];
    }
  }
  return data;
}

/** Apply a complete ordered ID list, including deletions, without touching local pending edits. */
export function applyWorkspaceDelta(
  previous: Record<string, unknown>,
  old: DeltaCheckpoint,
  delta: WorkspaceDelta,
): Record<string, unknown> {
  if (delta.unchanged)
    return { ...previous, ...(delta.updatedAt ? { updatedAt: delta.updatedAt } : {}) };
  if (delta.snapshot) return delta.snapshot;
  const flat = flattenWorkspace(previous);
  const next: Record<string, unknown> = { ...flat, ...delta.set };
  for (const key of Object.keys(old.fields))
    if (!(key in delta.checkpoint.fields)) delete next[key];
  for (const [field, patch] of Object.entries(delta.collections || {})) {
    const prior = Array.isArray(flat[field]) ? (flat[field] as Record<string, unknown>[]) : [];
    const rows = new Map(
      prior
        .filter((row) => row && typeof row.id === "string")
        .map((row) => [row.id as string, row]),
    );
    for (const row of patch.items) if (typeof row.id === "string") rows.set(row.id, row);
    if (new Set(patch.order).size !== patch.order.length || patch.order.some((id) => !rows.has(id)))
      throw new Error("Incomplete workspace delta.");
    next[field] = patch.order.map((id) => rows.get(id)!);
  }
  return unflattenWorkspace(next);
}

export function createWorkspaceDeltaReader(scope: DeltaScope, account: string) {
  let supported = false;
  let disabled = false;
  let checkpoint: DeltaCheckpoint | null = null;
  let raw: Record<string, unknown> = {};
  let envelope: Record<string, unknown> = {};
  return {
    async read(
      legacy: (delta: boolean) => Promise<Response>,
      signal: AbortSignal,
      full = false,
    ): Promise<Response> {
      const readFullSnapshot = async (delta: boolean) => {
        const response = await legacy(delta);
        if (scope === "core" && response.ok && response.status !== 304)
          await recordCoreResponse(account, response, "full-snapshot");
        return response;
      };
      if (full) {
        checkpoint = null;
        supported = false;
      }
      if (!supported) {
        const response = await readFullSnapshot(!disabled);
        if (!disabled && response.ok && response.headers.get("X-Workspace-Delta") === "1") {
          const initial = await response.clone().json();
          if (signal.aborted) throw new Error("Workspace read cancelled.");
          if (
            initial.workspaceCheckpoint?.version &&
            initial.email?.toLowerCase() === account.trim().toLowerCase() &&
            initial.data
          ) {
            const { workspaceCheckpoint, ...rest } = initial;
            checkpoint = workspaceCheckpoint as DeltaCheckpoint;
            envelope = rest;
            raw =
              scope === "core"
                ? initial.data
                : { ...initial.data, trackerRevision: initial.revision };
            supported = true;
          }
        }
        return response;
      }
      const post = (payload: object) =>
        fetch("/api/workspace-delta", {
          method: "POST",
          cache: "no-store",
          signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scope, expectedAccount: account, ...payload }),
        });
      if (!checkpoint) {
        supported = false;
        return readFullSnapshot(!disabled);
      }
      // Most polls are unchanged. Send the small version first and upload the
      // record manifest only when a patch is actually needed.
      const check = await post({ version: checkpoint.version });
      if (check.status === 501 || check.status === 400 || check.status === 413) {
        supported = false;
        disabled = true;
        checkpoint = null;
        return readFullSnapshot(false);
      }
      if (!check.ok) return check;
      const checkForActivity = scope === "core" ? check.clone() : null;
      const version = (await check.json()) as {
        email: string;
        scope: DeltaScope;
        version: string | null;
        updatedAt?: string;
      };
      if (signal.aborted) throw new Error("Workspace read cancelled.");
      if (version.email?.toLowerCase() !== account.trim().toLowerCase() || version.scope !== scope)
        throw new Error("Workspace account changed.");
      if (scope === "core")
        await recordCoreResponse(
          account,
          checkForActivity!,
          version.version === checkpoint.version ? "unchanged-check" : "version-check",
        );
      if (version.version === checkpoint.version) {
        const headers = new Headers({
          ETag: `W/"wd-${scope}-${checkpoint.version}"`,
          "X-Workspace-Delta": "1",
        });
        if (version.updatedAt) headers.set("X-Workspace-Updated-At", version.updatedAt);
        return new Response(null, { status: 304, headers });
      }
      const response = await post({ checkpoint });
      if (response.status === 501 || response.status === 400 || response.status === 413) {
        supported = false;
        disabled = true;
        checkpoint = null;
        return readFullSnapshot(false);
      }
      if (!response.ok) return response;
      const responseForActivity = scope === "core" ? response.clone() : null;
      const body = (await response.json()) as {
        email: string;
        scope: DeltaScope;
        delta: WorkspaceDelta | null;
      };
      if (signal.aborted) throw new Error("Workspace read cancelled.");
      if (body.email?.toLowerCase() !== account.trim().toLowerCase() || body.scope !== scope)
        throw new Error("Workspace account changed.");
      if (scope === "core")
        await recordCoreResponse(
          account,
          responseForActivity!,
          body.delta?.snapshot ? "full-snapshot" : "delta-update",
        );
      if (!body.delta || (!checkpoint && !body.delta.snapshot)) {
        supported = false;
        disabled = true;
        checkpoint = null;
        return readFullSnapshot(false);
      }
      const delta = body.delta;
      let next: Record<string, unknown>;
      try {
        if (
          !/^[a-f0-9]{64}$/.test(delta.checkpoint?.version || "") ||
          !delta.checkpoint.fields ||
          !delta.checkpoint.records
        )
          throw new Error("Invalid workspace checkpoint.");
        next = checkpoint ? applyWorkspaceDelta(raw, checkpoint, delta) : delta.snapshot!;
      } catch {
        supported = false;
        disabled = true;
        checkpoint = null;
        return readFullSnapshot(false);
      }
      raw = next;
      checkpoint = delta.checkpoint;
      const headers = new Headers({
        "Content-Type": "application/json",
        ETag: `W/"wd-${scope}-${checkpoint.version}"`,
        "X-Workspace-Delta": "1",
      });
      if (delta.updatedAt) headers.set("X-Workspace-Updated-At", delta.updatedAt);
      if (delta.unchanged) return new Response(null, { status: 304, headers });
      if (scope === "core") {
        envelope = {
          ...envelope,
          authenticated: true,
          email: body.email,
          exists: true,
          data: next,
        };
      } else {
        const { trackerRevision, ...data } = next;
        envelope = {
          ...envelope,
          email: body.email,
          data: {
            ...data,
            subscriptionJournalImported: data.subscriptionJournalImported || false,
            assetRecords: data.assetRecords || {},
            assetDocuments: data.assetDocuments || {},
          },
          revision: trackerRevision || 0,
        };
      }
      return new Response(JSON.stringify(envelope), { status: 200, headers });
    },
  };
}
