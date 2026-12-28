import { databaseFailure } from "@/lib/databaseQuota";
import { readWorkspaceDelta } from "@/lib/workspaceDelta";
import { createServerTiming } from "@/lib/serverTiming";
import { isManualTrackerRecords } from "@/lib/manualTrackers";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  getDatabaseStatus,
  getTrackerWorkspaceForSync,
  saveTrackerWorkspace,
  type TrackerPatch,
} from "@/lib/db";
import { isSubscriptionList } from "@/lib/subscriptionValidation";
import { isAirtelData } from "@/lib/airtelValidation";
import { isAssetDocuments } from "@/lib/assetDocuments";

import { isAssetRecords } from "@/lib/assetRecords";

const json = (body: unknown, status = 200, timing?: string) =>
  NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      ...(timing ? { "Server-Timing": timing } : {}),
    },
  });
export async function GET(request: NextRequest) {
  const timing = createServerTiming();
  const respond = (body: unknown, status = 200) => json(body, status, timing.header());
  try {
    const session = await timing.measure("auth", () => auth());
    const email = session?.user?.email;
    if (!email) return respond({ error: "Sign in to sync trackers." }, 401);
    if (
      request?.url &&
      new URL(request.url).searchParams.get("delta") === "1" &&
      process.env.DATABASE_URL
    ) {
      const initial = await timing
        .measure("database", () => readWorkspaceDelta(email, "trackers", null))
        .catch((error) => {
          if ((error as { code?: string })?.code === "42P01") return null;
          throw error;
        });
      if (initial?.snapshot) {
        const { trackerRevision, ...data } = initial.snapshot;
        return NextResponse.json(
          {
            email: email.toLowerCase(),
            data: {
              ...data,
              subscriptionJournalImported: data.subscriptionJournalImported || false,
              assetRecords: data.assetRecords || {},
              assetDocuments: data.assetDocuments || {},
            },
            revision: trackerRevision || 0,
            dbStatus: getDatabaseStatus(),
            workspaceCheckpoint: initial.checkpoint,
          },
          {
            headers: {
              "Cache-Control": "private, no-store",
              "Server-Timing": timing.header(),
              "X-Workspace-Delta": "1",
              ETag: `W/"wd-trackers-${initial.checkpoint.version}"`,
            },
          },
        );
      }
    }
    const result = await timing.measure("database", () =>
      getTrackerWorkspaceForSync(email, request?.headers.get("If-None-Match")),
    );
    const headers = {
      ...(process.env.DATABASE_URL ? { "X-Workspace-Delta": "1" } : {}),
      "Cache-Control": "private, no-store",
      "Server-Timing": timing.header(),
      ...(result.etag ? { ETag: result.etag } : {}),
    };
    if (result.unchanged) return new NextResponse(null, { status: 304, headers });
    const data = result.data;
    return NextResponse.json(
      {
        email: email.toLowerCase(),
        data: {
          subscriptions: data?.subscriptions,
          airtel: data?.airtel,
          subscriptionJournalImported: data?.subscriptionJournalImported || false,
          manualTrackerRecords: data?.manualTrackerRecords,
          assetRecords: data?.assetRecords || {},
          assetDocuments: data?.assetDocuments || {},
        },
        revision: data?.trackerRevision || 0,
        dbStatus: getDatabaseStatus(),
      },
      { headers },
    );
  } catch (error) {
    return respond(
      databaseFailure(error, "Could not read saved trackers. Your local copy is preserved."),
      503,
    );
  }
}

export async function PATCH(request: NextRequest) {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return json({ error: "Sign in to sync trackers." }, 401);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body) ||
    !Number.isInteger(body.revision) ||
    body.revision < 0 ||
    !body.patch ||
    typeof body.patch !== "object" ||
    Array.isArray(body.patch)
  )
    return json({ error: "Invalid tracker update." }, 400);
  const patch = body.patch as TrackerPatch;
  if (
    Object.keys(patch).some(
      (key) =>
        ![
          "manualTrackerRecords",
          "subscriptions",
          "airtel",
          "subscriptionJournalImported",
          "assetDocuments",
          "assetRecords",
        ].includes(key),
    ) ||
    (patch.manualTrackerRecords !== undefined &&
      !isManualTrackerRecords(patch.manualTrackerRecords)) ||
    (patch.assetRecords !== undefined && !isAssetRecords(patch.assetRecords)) ||
    (patch.assetDocuments !== undefined && !isAssetDocuments(patch.assetDocuments)) ||
    (patch.subscriptions !== undefined && !isSubscriptionList(patch.subscriptions)) ||
    (patch.airtel !== undefined && !isAirtelData(patch.airtel)) ||
    (patch.subscriptionJournalImported !== undefined &&
      typeof patch.subscriptionJournalImported !== "boolean")
  )
    return json({ error: "Invalid tracker records." }, 400);
  if (
    typeof body.expectedAccount !== "string" ||
    body.expectedAccount.toLowerCase() !== email.toLowerCase()
  )
    return json({ error: "The signed-in account changed. Refresh before saving." }, 409);
  try {
    const result = await saveTrackerWorkspace(email, patch, body.revision);
    if (result.conflict)
      return json(
        {
          error:
            "Another device changed these records. Reload the saved version before retrying; your local draft is preserved.",
        },
        409,
      );
    if (!result.success)
      return json({ error: "Database save unavailable. Your local copy is preserved." }, 503);
    return json({
      success: true,
      revision: result.data?.trackerRevision,
      savedAt: result.data?.updatedAt,
      dbStatus: getDatabaseStatus(),
    });
  } catch (error) {
    return json(databaseFailure(error, "Database save failed. Your local copy is preserved."), 503);
  }
}
