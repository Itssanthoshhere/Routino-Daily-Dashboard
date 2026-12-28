import { calendarPages } from "@/lib/calendarPages";
import { DashboardEvent, DashboardMail } from "@/types/dashboard";

export const OUTLOOK_CALLBACK_PATH = "/api/outlook/callback";

export function getOutlookClientId(): string {
  return process.env.AZURE_AD_CLIENT_ID || process.env.MICROSOFT_CLIENT_ID || "";
}

export function getOutlookClientSecret(): string {
  return process.env.AZURE_AD_CLIENT_SECRET || process.env.MICROSOFT_CLIENT_SECRET || "";
}

export function getOutlookTenantId(): string {
  return process.env.AZURE_AD_TENANT_ID || "common";
}

export function getOutlookRedirectUri(): string {
  if (process.env.OUTLOOK_REDIRECT_URI) {
    return process.env.OUTLOOK_REDIRECT_URI;
  }
  const appUrl =
    process.env.NEXTAUTH_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  return `${appUrl.replace(/\/$/, "")}${OUTLOOK_CALLBACK_PATH}`;
}

export function hasOutlookCredentials(): boolean {
  return Boolean(getOutlookClientId() && getOutlookClientSecret());
}

/**
 * Exchange OAuth authorization code for Microsoft Graph tokens.
 */
export async function exchangeOutlookCode(code: string, redirectUri: string) {
  const tenant = getOutlookTenantId();
  const tokenUrl = `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`;

  const params = new URLSearchParams({
    client_id: getOutlookClientId(),
    client_secret: getOutlookClientSecret(),
    code,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
    scope: "offline_access User.Read Mail.Read Calendars.Read",
  });

  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Failed to exchange Microsoft code: ${errorText}`);
  }

  return (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
    token_type: string;
    scope: string;
  };
}

export class OutlookTokenRefreshError extends Error {
  constructor(public readonly needsReconnect: boolean) {
    super("Outlook token refresh failed.");
  }
}

/**
 * Refresh an expired Microsoft Graph access token.
 */
export async function refreshOutlookToken(refreshToken: string, redirectUri: string) {
  const tenant = getOutlookTenantId();
  const tokenUrl = `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`;

  const params = new URLSearchParams({
    client_id: getOutlookClientId(),
    client_secret: getOutlookClientSecret(),
    refresh_token: refreshToken,
    redirect_uri: redirectUri,
    grant_type: "refresh_token",
    scope: "offline_access User.Read Mail.Read Calendars.Read",
  });

  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
    signal: AbortSignal.timeout(15000),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new OutlookTokenRefreshError(
      ["invalid_grant", "interaction_required", "consent_required"].includes(body.error),
    );
  }

  return (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };
}

/**
 * Fetch authenticated Microsoft user profile details.
 */
export async function fetchOutlookUser(accessToken: string) {
  const res = await fetch("https://graph.microsoft.com/v1.0/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    throw new Error("Failed to fetch Microsoft profile");
  }

  const json = await res.json();
  return {
    id: json.id,
    displayName: json.displayName || "Outlook User",
    email: json.mail || json.userPrincipalName || "",
  };
}

/**
 * Fetch upcoming events from Microsoft Outlook Calendar via Microsoft Graph.
 */
export async function fetchOutlookEvents(
  accessToken: string,
  range?: { start: string; end: string },
): Promise<DashboardEvent[]> {
  const now = new Date();
  const week = new Date(now);
  week.setDate(week.getDate() + 7);

  const startStr = range?.start || now.toISOString();
  const endStr = range?.end || week.toISOString();

  const url = `https://graph.microsoft.com/v1.0/me/calendarView?startDateTime=${encodeURIComponent(startStr)}&endDateTime=${encodeURIComponent(endStr)}&$top=25&$orderby=start/dateTime`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Prefer: 'outlook.timezone="UTC"',
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.text();
    console.error("[outlook] Error fetching calendar events:", errorBody);
    throw new Error(`Outlook calendar events fetch failed (HTTP ${res.status}): ${errorBody}`);
  }

  const items = await calendarPages(
    url,
    (next) =>
      fetch(next, {
        headers: { Authorization: `Bearer ${accessToken}`, Prefer: 'outlook.timezone="UTC"' },
        cache: "no-store",
      }),
    "outlook",
    res,
  );

  return items.map((item: any): DashboardEvent => ({
    id: `outlook-${item.id}`,
    summary: item.subject || "Untitled meeting",
    status:
      item.isCancelled === true
        ? "cancelled"
        : item.showAs === "tentative"
          ? "tentative"
          : "confirmed",
    // Match Graph availability: working elsewhere, like free, does not reserve time.
    // Unknown/missing availability remains busy rather than silently freeing a slot.
    transparency:
      item.showAs === "free" || item.showAs === "workingElsewhere" ? "transparent" : "opaque",
    description: item.bodyPreview || "",
    htmlLink: item.webLink || "https://outlook.live.com/calendar",
    start: {
      dateTime: item.start?.dateTime
        ? /(?:Z|[+-]\d{2}:\d{2})$/.test(item.start.dateTime)
          ? item.start.dateTime
          : `${item.start.dateTime}Z`
        : undefined,
    },
    end: {
      dateTime: item.end?.dateTime
        ? /(?:Z|[+-]\d{2}:\d{2})$/.test(item.end.dateTime)
          ? item.end.dateTime
          : `${item.end.dateTime}Z`
        : undefined,
    },
    meetLink: item.onlineMeeting?.joinUrl,
    location: item.location?.displayName,
    tag: "OUTLOOK",
    color: "#0078d4", // Microsoft Blue
    source: "outlook",
  }));
}

/**
 * Fetch unread inbox messages from Microsoft Outlook via Microsoft Graph.
 */
export type OutlookMessagesPage = {
  messages: DashboardMail[];
  nextLink: string | null;
};

export async function fetchOutlookMessages(
  accessToken: string,
  top = 8,
  nextLink?: string,
): Promise<OutlookMessagesPage> {
  const initialUrl = `https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages?$filter=isRead eq false&$top=${top}&$orderby=receivedDateTime desc`;
  let url = initialUrl;

  if (nextLink) {
    const parsedNextLink = new URL(nextLink);
    if (
      parsedNextLink.protocol !== "https:" ||
      parsedNextLink.hostname !== "graph.microsoft.com" ||
      parsedNextLink.pathname !== "/v1.0/me/mailFolders/inbox/messages"
    ) {
      throw new Error("Invalid Microsoft Graph paging URL.");
    }
    url = parsedNextLink.toString();
  }

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorBody = await res.text();
    console.error("[outlook] Error fetching unread messages:", errorBody);
    throw new Error(`Outlook unread messages fetch failed (HTTP ${res.status}): ${errorBody}`);
  }

  const json = await res.json();
  const items = json.value || [];

  const messages = items.map((msg: any): DashboardMail => {
    const sender = msg.from?.emailAddress?.name || msg.from?.emailAddress?.address || "Outlook";
    return {
      id: `outlook-${msg.id}`,
      from: sender,
      subject: msg.subject || "No subject",
      date: msg.receivedDateTime || new Date().toISOString(),
      snippet: msg.bodyPreview || "",
      read: false,
      starred: msg.importance === "high",
      category: "outlook",
      href:
        msg.webLink ||
        `https://outlook.live.com/mail/0/deeplink/read/${encodeURIComponent(msg.id)}`,
      source: "outlook",
    };
  });

  return {
    messages,
    nextLink: typeof json["@odata.nextLink"] === "string" ? json["@odata.nextLink"] : null,
  };
}

/** Count unread Outlook Inbox messages received in the last 48 hours. */
export async function fetchOutlookRecentUnreadCount(accessToken: string): Promise<number> {
  const initial = new URL("https://graph.microsoft.com/v1.0/me/mailFolders/inbox/messages");
  initial.searchParams.set(
    "$filter",
    `isRead eq false and receivedDateTime ge ${new Date(Date.now() - 48 * 3600000).toISOString()}`,
  );
  initial.searchParams.set("$top", "500");
  initial.searchParams.set("$select", "id");
  let url = initial.toString();
  const ids = new Set<string>(),
    seen = new Set<string>();
  for (let page = 0; page < 10; page++) {
    const parsed = new URL(url);
    if (
      parsed.protocol !== "https:" ||
      parsed.hostname !== "graph.microsoft.com" ||
      parsed.pathname !== initial.pathname ||
      seen.has(url)
    )
      throw new Error("Invalid Outlook count pagination.");
    seen.add(url);
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Recent Outlook unread count unavailable.");
    const data = await response.json();
    if (!Array.isArray(data.value)) throw new Error("Invalid Outlook unread count.");
    for (const message of data.value) {
      if (typeof message?.id !== "string") throw new Error("Invalid Outlook message ID.");
      ids.add(message.id);
    }
    if (!data["@odata.nextLink"]) return ids.size;
    if (typeof data["@odata.nextLink"] !== "string")
      throw new Error("Invalid Outlook count pagination.");
    url = data["@odata.nextLink"];
  }
  throw new Error("Recent Outlook unread count exceeded the pagination limit.");
}
