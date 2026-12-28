"use client";
import { useEffect, useState } from "react";
import { instagramPreview } from "@/lib/instagramPreview";
export function SavedInstagramPreview({ url, title }: { url: string; title: string }) {
  const preview = instagramPreview(url);
  const [active, setActive] = useState(false),
    [state, setState] = useState<"loading" | "ready" | "blocked">("loading");
  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(
      () => setState((value) => (value === "loading" ? "blocked" : value)),
      12000,
    );
    return () => window.clearTimeout(timer);
  }, [active, url]);
  const button = "btn-theme min-h-11 rounded-lg border border-line bg-white px-3 text-[11px]";
  if (!preview) return null;
  return (
    <section
      aria-label={`Instagram preview for ${title}`}
      className="mt-2 rounded-xl border border-line bg-stone-50 p-2 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">Instagram preview</span>
        <button
          type="button"
          aria-expanded={active}
          className={button}
          onClick={() => {
            setState("loading");
            setActive(!active);
          }}
        >
          {active ? "Hide preview" : "Load preview"}
        </button>
      </div>
      {!active ? (
        <p className="mt-1 text-[11px] text-muted">Loads from Instagram on request.</p>
      ) : (
        <div className="mt-2 space-y-1.5">
          {state === "loading" && (
            <p role="status" className="text-muted">
              Loading Instagram…
            </p>
          )}
          {state === "blocked" && (
            <p role="status" className="text-muted">
              The preview may be unavailable or blocked. You can still open the original post.
            </p>
          )}
          <iframe
            title={`Instagram post: ${title}`}
            src={preview.embedUrl}
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            allow="fullscreen; picture-in-picture; encrypted-media"
            referrerPolicy="no-referrer"
            allowFullScreen
            className="mx-auto block h-[min(360px,50dvh)] w-full max-w-[420px] rounded-lg border border-line bg-white"
            onLoad={() => setState((value) => (value === "blocked" ? "blocked" : "ready"))}
            onError={() => setState("blocked")}
          />
          <p className="text-[11px] text-muted">
            Blank or restricted preview? Open the original in Instagram.
          </p>
          <a
            href={preview.postUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={`${button} inline-flex items-center`}
          >
            Open in Instagram
          </a>
        </div>
      )}
    </section>
  );
}
