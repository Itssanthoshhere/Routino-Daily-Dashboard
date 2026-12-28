import { hasWorkspaceMutation } from "@/lib/workspacePatch";
import { databaseFailure } from "@/lib/databaseQuota";
import { readWorkspaceDelta } from "@/lib/workspaceDelta";
import { workspaceSaveReadFields } from "@/lib/workspaceProjection";
import { createServerTiming } from "@/lib/serverTiming";
import { validAwaySession } from "@/lib/timeAway";
import { mergeHabitRecords } from "@/lib/habitMerge";
import { coreCollections, mergeCollection, type CollectionChanges } from "@/lib/collectionChanges";
import { workspaceValidationError } from "@/lib/workspaceValidation";
import { isTaskActivity } from "@/lib/taskActivity";
import { NextRequest, NextResponse } from "next/server";
import { isTaskRecurrence } from "@/lib/taskRecurrence";
import { mergeTaskRecords } from "@/lib/taskMerge";
import { isSubscriptionDate, isSubscriptionList } from "@/lib/subscriptionValidation";
import { auth } from "@/lib/auth";
import {
  getUserWorkspace,
  getWorkspaceForSync,
  saveUserWorkspace,
  getDatabaseStatus,
} from "@/lib/db";

export async function GET(req: NextRequest) {
  const timing = createServerTiming();
  try {
    const session = await timing.measure("auth", () => auth());
    const email = session?.user?.email;
    const dbStatus = getDatabaseStatus();

    if (!email) {
      return NextResponse.json(
        {
          authenticated: false,
          dbStatus,
          message: "Sign in with Google to sync your workspace with the database.",
        },
        {
          status: 401,
          headers: { "Cache-Control": "private, no-store", "Server-Timing": timing.header() },
        },
      );
    }

    const scope = req?.url ? new URL(req.url).searchParams.get("scope") : null;
    if (
      scope === "core" &&
      new URL(req.url).searchParams.get("delta") === "1" &&
      process.env.DATABASE_URL
    ) {
      // The existing snapshot reader initializes the workspace table on a fresh database.
      const initial = await timing
        .measure("database", () => readWorkspaceDelta(email, "core", null))
        .catch((error) => {
          if ((error as { code?: string })?.code === "42P01") return null;
          throw error;
        });
      if (initial?.snapshot)
        return NextResponse.json(
          {
            authenticated: true,
            email,
            exists: true,
            data: initial.snapshot,
            dbStatus,
            workspaceCheckpoint: initial.checkpoint,
          },
          {
            headers: {
              "Cache-Control": "private, no-store",
              "Server-Timing": timing.header(),
              "X-Workspace-Delta": "1",
              ETag: `W/"wd-core-${initial.checkpoint.version}"`,
              ...(initial.updatedAt ? { "X-Workspace-Updated-At": initial.updatedAt } : {}),
            },
          },
        );
    }
    // The typing preview needs only habits and the revision used by its guarded save.
    const result =
      scope === "habits"
        ? {
            data: await timing.measure("database", () =>
              getUserWorkspace(email, ["habits", "coreRevision"]),
            ),
            unchanged: false,
            etag: undefined,
            updatedAt: undefined,
          }
        : await timing.measure("database", () =>
            getWorkspaceForSync(
              email,
              req?.headers.get("If-None-Match"),
              scope === "full" ? "full" : "core",
            ),
          );
    const headers = {
      ...(process.env.DATABASE_URL && scope !== "full" && scope !== "habits"
        ? { "X-Workspace-Delta": "1" }
        : {}),
      "Server-Timing": timing.header(),
      "Cache-Control": "private, no-store",
      ...(result.etag ? { ETag: result.etag } : {}),
      ...(result.updatedAt ? { "X-Workspace-Updated-At": result.updatedAt } : {}),
    };
    if (result.unchanged) return new NextResponse(null, { status: 304, headers });
    const data = result.data;
    return NextResponse.json(
      {
        authenticated: true,
        email,
        exists: !!data,
        data,
        dbStatus,
      },
      { headers },
    );
  } catch (err: unknown) {
    console.error("[user-data] Workspace read failed", err);
    return NextResponse.json(databaseFailure(err, "Could not load workspace data."), {
      status: 500,
      headers: { "Cache-Control": "private, no-store", "Server-Timing": timing.header() },
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const email = session?.user?.email;
    const dbStatus = getDatabaseStatus();

    if (!email) {
      return NextResponse.json(
        { error: "Unauthorized. Please sign in to sync workspace." },
        { status: 401, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid workspace payload." },
        { status: 400, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const invalid = workspaceValidationError(body);
    if (invalid) return NextResponse.json({ error: invalid }, { status: 400 });
    if (
      typeof body.expectedAccount !== "string" ||
      body.expectedAccount.toLowerCase() !== email.toLowerCase()
    )
      return NextResponse.json(
        { error: "The signed-in account changed. Refresh before saving.", conflict: true },
        { status: 409 },
      );
    const revision = body.expectedCoreRevision;
    if (!Number.isInteger(revision) || revision < 0)
      return NextResponse.json(
        { error: "Refresh Routino before saving: a workspace revision is required." },
        { status: 409 },
      );
    if (!hasWorkspaceMutation(body)) {
      if (!dbStatus.configured)
        return NextResponse.json(
          {
            success: false,
            error: "Workspace storage is temporarily unavailable. Your local draft is preserved.",
          },
          { status: 503 },
        );
      // A read confirms account/revision and availability without preparing a backup or writing.
      const current = await getUserWorkspace(email, ["coreRevision", "updatedAt"]);
      if ((current?.coreRevision || 0) !== revision)
        return NextResponse.json(
          {
            error:
              "Another device changed this workspace. Review the local and cloud copies before saving.",
            conflict: true,
          },
          { status: 409 },
        );
      return NextResponse.json(
        { success: true, noChange: true, revision, savedAt: current?.updatedAt, dbStatus },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const {
      subscriptions,
      replaceTaskIds,
      deletedTaskIds,
      tasks,
      customEvents,
      quickLinks,
      focusMinutes,
      soundEnabled,
      habits,
      notes,
      activeNav,
      deletedHabitIds,
      replaceHabitIds,
      replaceAllHabits,
    } = body;

    if (
      Array.isArray(tasks) &&
      tasks.some(
        (task) =>
          task?.recurrenceTemplate !== undefined &&
          (!task.recurrenceTemplate ||
            typeof task.recurrenceTemplate !== "object" ||
            typeof task.recurrenceTemplate.title !== "string" ||
            typeof task.recurrenceTemplate.meta !== "string" ||
            typeof task.recurrenceTemplate.priority !== "boolean" ||
            !isTaskRecurrence(task.recurrenceTemplate.recurrence) ||
            typeof task.recurrenceTemplate.dueDate !== "string" ||
            !isSubscriptionDate(task.recurrenceTemplate.dueDate.slice(0, 10))),
      )
    ) {
      return NextResponse.json({ error: "Invalid recurring task template." }, { status: 400 });
    }
    if (
      Array.isArray(tasks) &&
      tasks.some(
        (task) =>
          !task ||
          typeof task.id !== "string" ||
          (task.dependsOn !== undefined &&
            (!Array.isArray(task.dependsOn) ||
              task.dependsOn.some((id: unknown) => typeof id !== "string"))) ||
          !isTaskActivity(task.activity) ||
          (task.skipped !== undefined && typeof task.skipped !== "boolean") ||
          (task.recurrence !== undefined &&
            (!isTaskRecurrence(task.recurrence) ||
              typeof task.dueDate !== "string" ||
              !isSubscriptionDate(task.dueDate.slice(0, 10)))),
      )
    ) {
      return NextResponse.json({ error: "Invalid task records." }, { status: 400 });
    }
    const taskIds = (value: unknown) =>
      Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
    const mergingTasks =
      Array.isArray(tasks) && Array.isArray(replaceTaskIds) && Array.isArray(deletedTaskIds);
    const existingWorkspace = await getUserWorkspace(email, workspaceSaveReadFields(body));
    if ((existingWorkspace?.coreRevision || 0) !== revision)
      return NextResponse.json(
        {
          error:
            "Another device changed this workspace. Review the local and cloud copies before saving.",
          conflict: true,
        },
        { status: 409 },
      );
    if (subscriptions !== undefined && existingWorkspace?.trackerRevision !== undefined) {
      return NextResponse.json(
        {
          error:
            "Tracker records were updated. Refresh this tab and use tracker sync to save subscriptions.",
        },
        { status: 409, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    const savedHabits = Array.isArray(habits)
      ? mergeHabitRecords(existingWorkspace?.habits || [], habits, {
          deletedHabitIds,
          replaceHabitIds,
          replaceAllHabits,
          change: (body.collectionChanges as CollectionChanges | undefined)?.habits,
        })
      : existingWorkspace?.habits;

    if (subscriptions !== undefined && !isSubscriptionList(subscriptions)) {
      return NextResponse.json({ error: "Invalid subscriptions." }, { status: 400 });
    }

    const workspaceData = {
      ...existingWorkspace,
      subscriptions: Array.isArray(subscriptions)
        ? subscriptions
        : existingWorkspace?.subscriptions,
      // Omitted fields mean "leave as-is". Explicit empty arrays remain valid
      // user choices and must not be replaced with defaults or sample data.
      tasks: mergingTasks
        ? mergeTaskRecords(
            existingWorkspace?.tasks || [],
            tasks,
            taskIds(replaceTaskIds),
            taskIds(deletedTaskIds),
          )
        : Array.isArray(tasks)
          ? tasks
          : (existingWorkspace?.tasks ?? []),
      customEvents: Array.isArray(customEvents)
        ? customEvents
        : (existingWorkspace?.customEvents ?? []),
      quickLinks: Array.isArray(quickLinks) ? quickLinks : (existingWorkspace?.quickLinks ?? []),
      focusMinutes:
        typeof focusMinutes === "number" ? focusMinutes : (existingWorkspace?.focusMinutes ?? 90),
      soundEnabled:
        typeof soundEnabled === "boolean"
          ? soundEnabled
          : (existingWorkspace?.soundEnabled ?? true),
      habits: savedHabits ?? existingWorkspace?.habits,
      notes: Array.isArray(notes) ? notes : existingWorkspace?.notes,
      workspacePreferences: body.workspacePreferences ?? existingWorkspace?.workspacePreferences,
      subscriptionBudgets: body.subscriptionBudgets ?? existingWorkspace?.subscriptionBudgets,
      focusRecords: body.focusRecords ?? existingWorkspace?.focusRecords,
      taskTemplates: body.taskTemplates ?? existingWorkspace?.taskTemplates,
      activeNav:
        typeof activeNav === "string" ? activeNav : (existingWorkspace?.activeNav ?? "Overview"),
      updatedAt: new Date().toISOString(),
    };

    for (const field of coreCollections) {
      if (field === "habits") continue; // Habit history and explicit unchecks use one merge path above.
      const change = (body.collectionChanges as CollectionChanges | undefined)?.[field];
      if (change && Array.isArray(body[field]))
        (workspaceData as Record<string, unknown>)[field] = mergeCollection(
          (existingWorkspace?.[field] || []) as { id: string }[],
          body[field],
          change,
        );
    }
    if (
      (workspaceData.workspacePreferences || []).filter(
        (r: unknown) => validAwaySession(r) && !r.returnedAt,
      ).length > 1
    )
      return NextResponse.json(
        {
          error: "Another outing is already active. Compare your copies before saving.",
          conflict: true,
        },
        { status: 409 },
      );
    const fields = [
      "tasks",
      "customEvents",
      "quickLinks",
      "focusMinutes",
      "soundEnabled",
      "habits",
      "notes",
      "activeNav",
      "subscriptions",
      "workspacePreferences",
      "subscriptionBudgets",
      "focusRecords",
      "taskTemplates",
    ].filter((key) => Object.prototype.hasOwnProperty.call(body, key));
    const result = await saveUserWorkspace(
      email,
      workspaceData,
      [...fields, "updatedAt"],
      mergingTasks
        ? {
            incoming: tasks,
            replacedIds: taskIds(replaceTaskIds),
            deletedIds: taskIds(deletedTaskIds),
          }
        : undefined,
      revision,
    );

    if (result.conflict)
      return NextResponse.json(
        { error: "Another device saved changes. Your local draft is preserved.", conflict: true },
        { status: 409 },
      );
    return NextResponse.json(
      {
        ...(result.success ? { revision: revision + 1 } : {}),
        success: result.success,
        source: result.source,
        savedAt: result.success ? workspaceData.updatedAt : undefined,
        dbStatus,
        ...(result.success ? {} : databaseFailure(result, "Could not save workspace data.")),
      },
      { status: result.success ? 200 : 503, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err: unknown) {
    console.error("[user-data] Workspace write failed", err);
    return NextResponse.json(
      databaseFailure(
        err,
        "Workspace storage is temporarily unavailable. Your local draft is preserved.",
      ),
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
