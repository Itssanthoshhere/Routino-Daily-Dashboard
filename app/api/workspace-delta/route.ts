import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { databaseFailure } from "@/lib/databaseQuota";
import {
  checkWorkspaceDeltaVersion,
  readWorkspaceDelta,
  validDeltaCheckpoint,
  validDeltaVersion,
} from "@/lib/workspaceDelta";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const maxCheckpointBytes = 8 * 1024 * 1024;
async function readCheckpointBody(request: NextRequest) {
  if (Number(request.headers.get("content-length")) > maxCheckpointBytes)
    return { tooLarge: true as const };
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing request body.");
  const decoder = new TextDecoder();
  let bytes = 0,
    text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maxCheckpointBytes) {
      await reader.cancel();
      return { tooLarge: true as const };
    }
    text += decoder.decode(value, { stream: true });
  }
  return { body: JSON.parse(text + decoder.decode()) as Record<string, unknown> };
}
/** Read-only despite POST, since checkpoints can exceed URL/header limits. */
export async function POST(request: NextRequest) {
  const email = (await auth())?.user?.email;
  if (!email) return json({ error: "Sign in to sync." }, 401);
  let parsed;
  try {
    parsed = await readCheckpointBody(request);
  } catch {
    return json({ error: "Invalid checkpoint." }, 400);
  }
  if ("tooLarge" in parsed) return json({ error: "Checkpoint is too large." }, 413);
  const body = parsed.body;
  const versionOnly = body && validDeltaVersion(body.version) && body.checkpoint === undefined;
  if (
    !body ||
    (body.scope !== "core" && body.scope !== "trackers") ||
    (!versionOnly && body.checkpoint !== null && !validDeltaCheckpoint(body.checkpoint))
  )
    return json({ error: "Invalid checkpoint." }, 400);
  if (
    typeof body.expectedAccount !== "string" ||
    body.expectedAccount.trim().toLowerCase() !== email.trim().toLowerCase()
  )
    return json({ error: "The signed-in account changed." }, 409);
  if (!process.env.DATABASE_URL) return json({ error: "Delta sync is unavailable." }, 501);
  try {
    if (versionOnly) {
      const current = await checkWorkspaceDeltaVersion(email, body.scope);
      return json({
        email: email.toLowerCase(),
        scope: body.scope,
        version: current?.version || null,
        updatedAt: current?.updatedAt,
      });
    }
    const checkpoint = body.checkpoint;
    if (checkpoint !== null && !validDeltaCheckpoint(checkpoint))
      return json({ error: "Invalid checkpoint." }, 400);
    const delta = await readWorkspaceDelta(email, body.scope, checkpoint);
    return json({ email: email.toLowerCase(), scope: body.scope, delta });
  } catch (error) {
    return json(databaseFailure(error, "Workspace sync is temporarily unavailable."), 503);
  }
}
