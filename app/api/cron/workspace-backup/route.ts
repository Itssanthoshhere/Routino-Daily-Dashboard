import { backupExternalWorkspaces } from "@/lib/scheduledExternalBackups";
import { timingSafeEqual } from "node:crypto";
import { backupAllWorkspaces } from "@/lib/workspaceBackups";
export const maxDuration = 60;
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret)
    return Response.json({ error: "Backup schedule is not configured." }, { status: 503 });
  const supplied = Buffer.from(request.headers.get("authorization") || "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected))
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const deadline = Date.now() + 50_000;
  try {
    const created = await backupAllWorkspaces(deadline);
    const external = await backupExternalWorkspaces(deadline);
    const failed =
      external.failed +
      (external.attachmentFailures || 0) +
      ("deferred" in external ? external.deferred || 0 : 0);
    return Response.json(
      { success: failed === 0, created, external },
      { status: failed ? 503 : 200 },
    );
  } catch {
    console.error("Scheduled workspace backup failed.");
    return Response.json({ error: "Backup failed." }, { status: 503 });
  }
}
