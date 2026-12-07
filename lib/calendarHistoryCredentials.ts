import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
  createHash,
} from "node:crypto";
import { GoogleTokenRefreshCache } from "@/lib/googleTokenRefresh";
const tokens = new GoogleTokenRefreshCache();
function key(email: string) {
  const secret =
    process.env.CALENDAR_HISTORY_KEY ||
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET;
  if (!secret) throw Error("Calendar history encryption is not configured.");
  return Buffer.from(
    hkdfSync("sha256", secret, "routino-calendar-history", email, 32),
  );
}
export function sealHistoryCredential(email: string, refreshToken: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key(email), iv);
  cipher.setAAD(Buffer.from(email));
  const body = Buffer.concat([
    cipher.update(refreshToken, "utf8"),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), body]
    .map((v) => v.toString("base64url"))
    .join(".");
}
export function openHistoryCredential(email: string, value: string) {
  const [iv, tag, body] = value
    .split(".")
    .map((v) => Buffer.from(v, "base64url"));
  const decipher = createDecipheriv("aes-256-gcm", key(email), iv);
  decipher.setAAD(Buffer.from(email));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(body), decipher.final()]).toString(
    "utf8",
  );
}
export async function historyGoogleFetch(
  email: string,
  credential: string,
  url: string,
) {
  const refreshToken = openHistoryCredential(email, credential),
    cacheKey = createHash("sha256")
      .update(email + credential)
      .digest("hex");
  const accessToken = await tokens.get(cacheKey, async () => {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID || "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(12000),
      cache: "no-store",
    });
    const result = await response.json();
    if (
      !response.ok ||
      typeof result.access_token !== "string" ||
      !Number.isFinite(result.expires_in)
    )
      throw Error("Reconnect Google to resume calendar history.");
    return {
      accessToken: result.access_token,
      expiresAt: Date.now() + result.expires_in * 1000,
    };
  });
  return fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
}
