import { googleSessionCookie } from "@/lib/googleSessionCookie";
import { createHash } from "node:crypto";
import { GoogleTokenRefreshCache } from "@/lib/googleTokenRefresh";
import { getToken } from "next-auth/jwt";
import { cookies } from "next/headers";

const refreshedTokens = new GoogleTokenRefreshCache();

async function getGoogleSessionToken() {
  const jar = await cookies();
  const allCookies = jar.getAll();
  const cookie = allCookies.map(({ name, value }) => `${name}=${value}`).join("; ");
  const sessionCookie = googleSessionCookie(allCookies);

  const token = await getToken({
    req: { headers: { cookie } } as never,
    secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
    cookieName: sessionCookie?.name,
    secureCookie: sessionCookie ? sessionCookie.name.startsWith("__Secure-") : undefined,
  });

  return token;
}

export async function googleHistoryRefreshToken(email: string) {
  const token = await getGoogleSessionToken();
  if (token?.email?.toLowerCase() !== email.toLowerCase() || !token.googleRefreshToken)
    throw Error("Reconnect Google to enable resumable calendar history.");
  return token.googleRefreshToken;
}

async function getGoogleToken() {
  const token = await getGoogleSessionToken();
  if (!token?.googleAccessToken) throw new Error("Google account is not connected.");
  const expiresAt = token.googleExpiresAt ?? 0;
  if (expiresAt * 1000 > Date.now() + 60_000) return token.googleAccessToken;
  if (!token.googleRefreshToken) throw new Error("Google session expired. Reconnect your account.");
  // Scope by Google client and refresh credential; never put raw credentials in cache keys.
  // Authentication above still runs for every request, including cache hits.
  const refreshToken = token.googleRefreshToken;
  const key = createHash("sha256")
    .update(JSON.stringify([process.env.GOOGLE_CLIENT_ID, refreshToken]))
    .digest("hex");
  return refreshedTokens.get(key, async () => {
    const refresh = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID ?? "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    const result = await refresh.json();
    if (
      !refresh.ok ||
      typeof result.access_token !== "string" ||
      !result.access_token ||
      typeof result.expires_in !== "number" ||
      !Number.isFinite(result.expires_in) ||
      result.expires_in <= 0
    )
      throw new Error("Google session expired. Reconnect your account.");
    return { accessToken: result.access_token, expiresAt: Date.now() + result.expires_in * 1000 };
  });
}

export async function googleFetch(url: string, init?: RequestInit) {
  const accessToken = await getGoogleToken();
  const headers = new Headers(init?.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  const timeout = AbortSignal.timeout(20000);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  signal.throwIfAborted();
  return fetch(url, { ...init, headers, signal, cache: "no-store" });
}
