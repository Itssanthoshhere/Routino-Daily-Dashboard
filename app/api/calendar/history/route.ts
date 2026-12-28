import { auth } from "@/lib/auth";
import { googleFetch, googleHistoryRefreshToken } from "@/lib/google";
import { syncHistoryPage } from "@/lib/calendarHistory";
import {
  calendarHistoryPage,
  calendarHistoryVersion,
  calendarHistoryStore,
  enrollCalendarHistory,
  setupCalendarHistory,
  historyCredential,
} from "@/lib/calendarHistoryStore";
import { sealHistoryCredential } from "@/lib/calendarHistoryCredentials";
import { calendarCheckpoint, calendarHistoryChanges } from "@/lib/calendarHistoryDelta";
export const maxDuration = 60;
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
export async function GET(request: Request) {
  const session = await auth(),
    email = session?.user?.email?.toLowerCase().trim();
  if (!email)
    return json({ error: "Sign in to read your calendar history." }, 401);
  const params = new URL(request.url).searchParams;
  const cursor = params.get("cursor");
  if (cursor && cursor.length > 8192)
    return json({ error: "Invalid cursor." }, 400);
  try {
    if (cursor) return json(await calendarHistoryPage(email, cursor));
    if (params.get("incremental") === "1") {
      const checkpoint = params.get("checkpoint");
      if (checkpoint) return json(await calendarHistoryChanges(email, checkpoint));
      // If tracking cannot be installed, retain the existing full-snapshot
      // protocol until the schema is available.
      let initialCheckpoint: string | null = null;
      try { initialCheckpoint = await calendarCheckpoint(email); } catch {}
      if (initialCheckpoint) return json({ ...(await calendarHistoryPage(email)), checkpoint: initialCheckpoint });
    }
    const version = await calendarHistoryVersion(email);
    if (new URL(request.url).searchParams.get("knownVersion") === version)
      return json({ unchanged: true, version });
    return json({ ...(await calendarHistoryPage(email)), version });
  } catch {
    return json(
      {
        error:
          "Could not load the calendar archive. Previously loaded events are preserved.",
      },
      503,
    );
  }
}
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return json({ error: "Invalid origin." }, 403);
  const session = await auth(),
    email = session?.user?.email?.toLowerCase().trim();
  if (!email)
    return json({ error: "Sign in to sync your calendar history." }, 401);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  if (!body || !["start", "continue"].includes(body.action))
    return json({ error: "Choose start or continue." }, 400);
  try {
    if (body.action === "start") {
      const refreshToken = await googleHistoryRefreshToken(email);
      await setupCalendarHistory();
      await enrollCalendarHistory(
        email,
        sealHistoryCredential(email, refreshToken),
      );
    } else if (!(await historyCredential(email)))
      return json({ error: "Start calendar history before resuming." }, 409);
    const store = calendarHistoryStore(email),
      deadline = Date.now() + 40000;
    let pages = 0,
      worked = false;
    while (pages < 3 && Date.now() < deadline) {
      const step = await syncHistoryPage(store, (url) =>
        googleFetch(url, { signal: AbortSignal.timeout(12000) }),
      );
      pages++;
      worked = worked || step.worked;
      if (!step.worked) break;
    }
    if (body.incremental === true) return json({ worked, pages });
    const version = await calendarHistoryVersion(email);
    if (body.knownVersion === version) return json({ worked, pages, unchanged: true, version });
    return json({ worked, pages, ...(await calendarHistoryPage(email)), version });
  } catch {
    return json(
      {
        error:
          "Calendar sync paused. Saved events and checkpoints are preserved. Retry, or reconnect Google if permissions changed.",
      },
      503,
    );
  }
}
