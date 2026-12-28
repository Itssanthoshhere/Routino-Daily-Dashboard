import { createHash } from "node:crypto";
import { saveOutlookAccount, type OutlookAccountRecord } from "@/lib/db";
import {
  refreshOutlookToken,
  getOutlookRedirectUri,
  getOutlookClientId,
  OutlookTokenRefreshError,
} from "@/lib/outlook";

export class OutlookReconnectError extends Error {}
// Shared by mail pagination and the dashboard. A short grace window covers stale account reads.
const refreshes = new Map<string, { pending: Promise<string>; until: number }>();
export async function outlookAccessToken(
  email: string,
  account: OutlookAccountRecord,
): Promise<string> {
  if (!account.expiresAt || account.expiresAt > Date.now() + 60_000) return account.accessToken;
  if (!account.refreshToken) throw new OutlookReconnectError("Reconnect Outlook to continue.");
  const key = createHash("sha256")
    .update(JSON.stringify([email.toLowerCase(), getOutlookClientId(), account.refreshToken]))
    .digest("hex");
  for (const [key, value] of Array.from(refreshes))
    if (value.until <= Date.now()) refreshes.delete(key);
  const cached = refreshes.get(key);
  if (cached) return cached.pending;
  const entry = { until: Date.now() + 60_000, pending: Promise.resolve("") };
  entry.pending = (async () => {
    let refreshed;
    try {
      refreshed = await refreshOutlookToken(account.refreshToken!, getOutlookRedirectUri());
    } catch (error) {
      if (error instanceof OutlookTokenRefreshError && error.needsReconnect)
        throw new OutlookReconnectError("Reconnect Outlook to continue.");
      throw new Error("Outlook is temporarily unavailable. Try again later.");
    }
    if (
      typeof refreshed.access_token !== "string" ||
      !refreshed.access_token.trim() ||
      !Number.isFinite(refreshed.expires_in) ||
      refreshed.expires_in <= 0
    )
      throw new Error("Outlook returned an invalid token response.");
    // Do not report a successful refresh until the rotated credentials are durable.
    await saveOutlookAccount(email, {
      ...account,
      accessToken: refreshed.access_token,
      refreshToken: refreshed.refresh_token || account.refreshToken,
      expiresAt: Date.now() + refreshed.expires_in * 1000,
    });
    entry.until = Math.min(
      Date.now() + 60_000,
      Date.now() + Math.max(0, refreshed.expires_in * 1000 - 60_000),
    );
    return refreshed.access_token;
  })().catch((error) => {
    if (refreshes.get(key) === entry) refreshes.delete(key);
    throw error;
  });
  if (refreshes.size >= 100) refreshes.delete(refreshes.keys().next().value!);
  refreshes.set(key, entry);
  return entry.pending;
}
