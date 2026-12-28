import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { googleFetch } from "@/lib/google";
import { getUserWorkspace } from "@/lib/db";
import { awaySnapshot, validAwaySession } from "@/lib/timeAway";

/** Export only a previously saved, explicitly confirmed manual interval. */
export async function POST(request: Request) {
  const email = (await auth())?.user?.email;
  if (!email) return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  if (
    request.headers.get("origin") &&
    request.headers.get("origin") !== new URL(request.url).origin
  )
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  if (Number(request.headers.get("content-length")) > 4096)
    return NextResponse.json({ error: "Request too large." }, { status: 413 });
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body))
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  if (body.expectedAccount !== email || body.confirm !== true)
    return NextResponse.json(
      { error: "Confirm this outing in your current account." },
      { status: 409 },
    );
  try {
    const workspace = await getUserWorkspace(email, ["workspacePreferences"]);
    const record = workspace?.workspacePreferences?.find((r) => r.id === body.id);
    if (
      !validAwaySession(record) ||
      !record.returnedAt ||
      Date.parse(record.returnedAt) <= Date.parse(record.departureAt) ||
      Date.parse(record.returnedAt) > Date.now() + 60000
    )
      return NextResponse.json({ error: "Save a completed, valid outing first." }, { status: 400 });
    const snapshot = awaySnapshot(record);
    if (body.snapshot !== snapshot)
      return NextResponse.json({ error: "This outing changed. Review it again." }, { status: 409 });
    // Google custom IDs use base32hex. A deterministic hex ID also makes retries safe.
    const id =
      "routino" +
      createHash("sha256")
        .update(email + "\0" + record.id)
        .digest("hex");
    const base = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
    const load = () => googleFetch(`${base}/${id}`, { signal: AbortSignal.timeout(12000) });
    let response = await load();
    if (response.status === 404) {
      response = await googleFetch(base, {
        method: "POST",
        signal: AbortSignal.timeout(12000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          summary: `Time away${record.label ? " · " + record.label : ""}`,
          start: { dateTime: record.departureAt },
          end: { dateTime: record.returnedAt },
          extendedProperties: {
            private: { routinoAwayId: record.id, routinoAwaySnapshot: snapshot },
          },
        }),
      });
      if (response.status === 409) response = await load();
    }
    if (!response.ok) throw new Error("Calendar unavailable");
    const event = await response.json();
    if (
      event.extendedProperties?.private?.routinoAwayId !== record.id ||
      event.status === "cancelled"
    )
      return NextResponse.json(
        {
          error: "The calendar copy changed or was deleted. Check Google Calendar before retrying.",
        },
        { status: 409 },
      );
    return NextResponse.json(
      { event, snapshot: event.extendedProperties.private.routinoAwaySnapshot },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Calendar export failed. Your outing is still saved; retry safely." },
      { status: 502 },
    );
  }
}
