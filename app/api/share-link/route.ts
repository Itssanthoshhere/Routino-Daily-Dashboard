import { sharedLinkDraft } from "@/lib/sharedLink";
/** Receiving a share only opens a draft. It never writes an account or fetches the URL. */
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length")) > 16000)
    return Response.json({ error: "Shared text is too large." }, { status: 413 });
  try {
    if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))
      return Response.json({ error: "Use a text link share." }, { status: 415 });
    const reader = request.body?.getReader();
    let size = 0,
      text = "";
    const decoder = new TextDecoder();
    if (reader)
      try {
        while (true) {
          const part = await reader.read();
          if (part.done) break;
          size += part.value.byteLength;
          if (size > 16000)
            return Response.json({ error: "Shared text is too large." }, { status: 413 });
          text += decoder.decode(part.value, { stream: true });
        }
        text += decoder.decode();
      } finally {
        await reader.cancel().catch(() => {});
      }
    const form = new URLSearchParams(text);
    const field = (name: string) => (form.get(name) || "").slice(0, 6000);
    const draft = sharedLinkDraft({
      url: field("url"),
      text: field("text"),
      title: field("title"),
    });
    const destination = new URL("/dashboard?tab=saved", request.url);
    // Fragments are not sent to the dashboard server or included in subsequent Referer headers.
    destination.hash = new URLSearchParams(
      draft ? { share: "1", ...draft } : { share: "invalid" },
    ).toString();
    return new Response(null, {
      status: 303,
      headers: {
        Location: destination.pathname + destination.search + destination.hash,
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return Response.json(
      { error: "Could not read shared link. Copy it and use Save link." },
      { status: 400 },
    );
  }
}
