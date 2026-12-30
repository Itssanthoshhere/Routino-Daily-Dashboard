import { auth } from "@/lib/auth";
import { lookupPageTitle } from "@/lib/linkTitle";
import { consumeAccountRateLimit } from "@/lib/sharedRateLimit";
export const runtime = "nodejs";
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
export async function POST(request: Request) {
  const email = (await auth())?.user?.email;
  if (!email) return json({ title: null }, 401);
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return json({ title: null }, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return json({ title: null }, 415);
  const reader = request.body?.getReader();
  if (!reader) return json({ title: null }, 400);
  let text = "",
    size = 0;
  const decoder = new TextDecoder();
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 8192) return json({ title: null }, 413);
      text += decoder.decode(chunk.value, { stream: true });
    }
    text += decoder.decode();
    const value = JSON.parse(text);
    if (typeof value?.url !== "string" || value.url.length > 4000)
      return json({ title: null }, 400);
    let allowed: boolean;
    try {
      allowed = await consumeAccountRateLimit("link-title", email);
    } catch {
      return json({ title: null, error: "Title suggestions are temporarily unavailable." }, 503);
    }
    if (!allowed) return json({ title: null }, 429);
    return json({ title: await lookupPageTitle(value.url) });
  } catch {
    return json({ title: null }, 400);
  } finally {
    await reader.cancel().catch(() => {});
  }
}
