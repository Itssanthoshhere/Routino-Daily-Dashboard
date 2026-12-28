import { getUserWorkspace } from "@/lib/db";
import { createHash } from "node:crypto";
import { recheckFocus } from "@/lib/recheckFocus";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { googleFetch } from "@/lib/google";
import { focusStartAllowed } from "@/lib/reminderTiming";

async function update(request: Request, deleted: boolean) {
  const email = (await auth())?.user?.email;
  if (!email) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  try {
    const body = await request.json();
    if (typeof body.id !== "string" || !/^[a-zA-Z0-9_-]+$/.test(body.id))
      return NextResponse.json({ error: "Invalid event" }, { status: 400 });
    const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(body.id)}`;
    const existing = await googleFetch(url);
    const event = await existing.json();
    if (!existing.ok || event.status === "cancelled")
      return NextResponse.json({ error: "Focus event not found" }, { status: 404 });
    const properties = event.extendedProperties?.private;
    const marked =
      properties?.routinoKind === "focus" ||
      (properties?.routinoFocusRequest === body.id && /^routinofocus[a-f0-9]{64}$/.test(body.id));
    // Older Routino bookings predate private Google markers. Preserve their controls
    // only when this account's saved workspace independently records that event.
    const legacy =
      !marked &&
      event.summary?.startsWith("Focus: ") &&
      (await getUserWorkspace(email, ["customEvents"]))?.customEvents?.some(
        (saved) =>
          saved.id === body.id &&
          saved.source === "google" &&
          saved.isCustom !== true &&
          saved.summary?.startsWith("Focus: "),
      );
    if (!marked && !legacy)
      return NextResponse.json(
        {
          error:
            "This event is not a verified Routino focus session. Manage it in Google Calendar.",
        },
        { status: 404 },
      );
    if (
      body.expectedStart &&
      (new Date(event.start?.dateTime).getTime() !== new Date(body.expectedStart).getTime() ||
        new Date(event.end?.dateTime).getTime() !== new Date(body.expectedEnd).getTime())
    )
      return NextResponse.json(
        { error: "Session changed since that action; undo skipped." },
        { status: 409 },
      );
    const start = new Date(body.start);
    const end = new Date(body.end);
    if (
      !deleted &&
      (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start)
    )
      return NextResponse.json({ error: "Invalid time range" }, { status: 400 });
    const response = await googleFetch(url, {
      method: deleted ? "DELETE" : "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(event.etag ? { "If-Match": event.etag } : {}),
      },
      ...(!deleted
        ? {
            body: JSON.stringify({
              start: { dateTime: start.toISOString() },
              end: { dateTime: end.toISOString() },
            }),
          }
        : {}),
    });
    if (deleted && response.status === 410) return NextResponse.json({ success: true });
    const failure = response.ok ? null : await response.json().catch(() => null);
    return NextResponse.json(
      response.ok
        ? { success: true }
        : {
            error: `Google could not update this event (${response.status}${failure?.error?.errors?.[0]?.reason ? `: ${failure.error.errors[0].reason}` : ""})`,
          },
      { status: response.ok ? 200 : 502 },
    );
  } catch {
    return NextResponse.json({ error: "Calendar update failed" }, { status: 502 });
  }
}
export const PATCH = (request: Request) => update(request, false);
export const DELETE = (request: Request) => update(request, true);

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.email)
    return NextResponse.json({ error: "Sign in to Google first." }, { status: 401 });
  try {
    const body = await request.json();
    if (
      typeof body.idempotencyKey !== "string" ||
      !body.idempotencyKey ||
      body.idempotencyKey.length > 2000
    )
      return NextResponse.json(
        { error: "Refresh Routino before scheduling this session." },
        { status: 400 },
      );
    const id =
      "routinofocus" +
      createHash("sha256")
        .update(JSON.stringify([session.user.email.trim().toLowerCase(), body.idempotencyKey]))
        .digest("hex");
    const base = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
    const existing = await googleFetch(`${base}/${id}`);
    if (existing.ok) {
      const event = await existing.json();
      if (
        event.status !== "cancelled" &&
        event.extendedProperties?.private?.routinoFocusRequest === id
      )
        return NextResponse.json({ event });
      return NextResponse.json(
        { error: "This calendar session was removed or changed. Refresh before scheduling again." },
        { status: 409 },
      );
    }
    if (existing.status !== 404)
      return NextResponse.json(
        { error: "Could not verify this calendar request. Retry safely." },
        { status: 502 },
      );
    const start = new Date(body.start);
    const end = new Date(body.end);
    if (
      typeof body.title !== "string" ||
      !body.title.trim() ||
      body.title.length > 1000 ||
      !focusStartAllowed(start) ||
      !Number.isFinite(end.getTime()) ||
      end <= start ||
      end.getTime() <= Date.now() ||
      end.getTime() - start.getTime() > 6 * 3600000
    ) {
      return NextResponse.json({ error: "Choose a valid future focus session." }, { status: 400 });
    }
    if (body.requireFree === true) {
      if (!session.user.email || typeof body.timeZone !== "string")
        return NextResponse.json({ error: "Choose a scheduling timezone." }, { status: 400 });
      try {
        new Intl.DateTimeFormat("en", { timeZone: body.timeZone });
      } catch {
        return NextResponse.json({ error: "Invalid scheduling timezone." }, { status: 400 });
      }
      try {
        if (!(await recheckFocus(session.user.email, start, end, body.timeZone)))
          return NextResponse.json(
            { error: "This slot is no longer free. Refresh suggestions and choose another time." },
            { status: 409 },
          );
      } catch {
        return NextResponse.json(
          {
            error:
              "Could not recheck every connected calendar. No session was created; retry after syncing your calendars.",
          },
          { status: 503 },
        );
      }
    }
    const response = await googleFetch(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          extendedProperties: { private: { routinoKind: "focus", routinoFocusRequest: id } },
          summary: `Focus: ${body.title.trim()}`,
          description:
            typeof body.description === "string"
              ? body.description.slice(0, 8000)
              : "Scheduled from Routino",
          start: { dateTime: start.toISOString() },
          end: { dateTime: end.toISOString() },
          colorId: "10",
        }),
      },
    );
    if (response.status === 409) {
      const retry = await googleFetch(`${base}/${id}`);
      const event = retry.ok ? await retry.json() : null;
      if (
        event &&
        event.status !== "cancelled" &&
        event.extendedProperties?.private?.routinoFocusRequest === id
      )
        return NextResponse.json({ event });
      return NextResponse.json(
        { error: "This calendar request changed. Refresh before retrying." },
        { status: 409 },
      );
    }
    if (!response.ok)
      return NextResponse.json(
        {
          error:
            response.status === 403
              ? "Reconnect Google to allow calendar event creation."
              : "Google could not create this event. Please try again.",
        },
        { status: response.status === 403 ? 403 : 502 },
      );
    const event = await response.json();
    return NextResponse.json({ event });
  } catch {
    return NextResponse.json(
      { error: "Could not schedule with Google. Check your connection and Google sign-in." },
      { status: 502 },
    );
  }
}
