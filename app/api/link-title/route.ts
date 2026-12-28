import { auth } from "@/lib/auth";
import { lookupPageTitle } from "@/lib/linkTitle";
export const runtime = "nodejs";
const attempts = new Map<string, { at: number; count: number }>();
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
export async function POST(request: Request) {
  const email = (await auth())?.user?.email;
  if (!email) return json({ title: null }, 401);
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return json({ title: null }, 403);
  const now = Date.now();
  for (const [key, value] of Array.from(attempts)) if (now - value.at > 60000) attempts.delete(key);
  const bucket = attempts.get(email) || { at: now, count: 0 };
  if (bucket.count >= 20) return json({ title: null }, 429);
  if (attempts.size >= 256 && !attempts.has(email)) attempts.delete(attempts.keys().next().value!);
  attempts.set(email, { ...bucket, count: bucket.count + 1 });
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
    return json({ title: await lookupPageTitle(value.url) });
  } catch {
    return json({ title: null }, 400);
  } finally {
    await reader.cancel().catch(() => {});
  }
}
