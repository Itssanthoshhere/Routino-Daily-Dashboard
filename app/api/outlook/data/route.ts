import { outlookAccessToken, OutlookReconnectError } from "@/lib/outlookAccess";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getOutlookAccount } from "@/lib/db";
import {
  fetchOutlookRecentUnreadCount,
  fetchOutlookEvents,
  fetchOutlookMessages,
} from "@/lib/outlook";

export async function GET() {
  const session = await auth();
  const userEmail = session?.user?.email;

  if (!userEmail) {
    return NextResponse.json({
      authenticated: false,
      connected: false,
      events: [],
      unread: [],
      syncStatus: {
        calendar: "not_connected",
        mail: "not_connected",
        overall: "not_connected",
      },
    });
  }

  try {
    const account = await getOutlookAccount(userEmail);
    if (!account || !account.accessToken) {
      return NextResponse.json({
        authenticated: true,
        connected: false,
        events: [],
        unread: [],
        syncStatus: {
          calendar: "not_connected",
          mail: "not_connected",
          overall: "not_connected",
        },
      });
    }

    let accessToken: string;
    try {
      accessToken = await outlookAccessToken(userEmail, account);
    } catch (error) {
      const needsReconnect = error instanceof OutlookReconnectError;
      return NextResponse.json(
        {
          error: needsReconnect
            ? "Reconnect Outlook to continue."
            : "Outlook is temporarily unavailable. Try again later.",
          needsReconnect,
          connected: true,
        },
        { status: needsReconnect ? 401 : 503, headers: { "Cache-Control": "private, no-store" } },
      );
    }

    const rangeStart = new Date(),
      rangeEnd = new Date(rangeStart);
    rangeEnd.setDate(rangeEnd.getDate() + 7);
    const range = { start: rangeStart.toISOString(), end: rangeEnd.toISOString() };
    const [eventsResult, messagesResult, inboxCountResult] = await Promise.allSettled([
      fetchOutlookEvents(accessToken, range),
      fetchOutlookMessages(accessToken),
      fetchOutlookRecentUnreadCount(accessToken),
    ]);

    const eventsOk = eventsResult.status === "fulfilled";
    const messagesOk = messagesResult.status === "fulfilled";

    const events = eventsOk ? eventsResult.value : [];
    const unreadPage = messagesOk ? messagesResult.value : { messages: [], nextLink: null };
    const unread = unreadPage.messages;

    const syncStatus = {
      calendar: eventsOk ? ("checked" as const) : ("failed" as const),
      mail: messagesOk ? ("checked" as const) : ("failed" as const),
      overall:
        eventsOk && messagesOk
          ? ("checked" as const)
          : !eventsOk && !messagesOk
            ? ("failed" as const)
            : ("partial" as const),
    };

    return NextResponse.json({
      authenticated: true,
      connected: true,
      profile: {
        email: account.email,
        name: account.name,
      },
      calendarCoverage: {
        source: "Outlook Calendar",
        ...range,
        checkedAt: new Date().toISOString(),
        complete: eventsOk,
      },
      events,
      unread,
      unreadNextLink: unreadPage.nextLink,
      recentUnreadCount: inboxCountResult.status === "fulfilled" ? inboxCountResult.value : null,
      syncStatus,
    });
  } catch (error) {
    console.error("[outlook] Failed to load data:", error);
    return NextResponse.json(
      {
        authenticated: true,
        connected: false,
        events: [],
        unread: [],
        syncStatus: {
          calendar: "failed",
          mail: "failed",
          overall: "failed",
        },
        error: "Failed to load Outlook data",
      },
      { status: 500 },
    );
  }
}
