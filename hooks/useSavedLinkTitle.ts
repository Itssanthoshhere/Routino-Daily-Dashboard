"use client";
import { useEffect, useRef, useState } from "react";
import { savedLinkUrl } from "@/lib/savedLinks";
export function useSavedLinkTitle(url: string, initial = "") {
  const [title, setTitle] = useState(initial),
    [status, setStatus] = useState<"idle" | "loading" | "suggested" | "unavailable">("idle");
  const manual = useRef(!!initial.trim()),
    request = useRef<AbortController | null>(null);
  useEffect(() => {
    if (manual.current) {
      setStatus("idle");
      return;
    }
    setTitle("");
    setStatus("idle");
    const parsed = savedLinkUrl(url);
    if (!parsed || !parsed.hostname.includes(".")) return;
    let active = true;
    const controller = new AbortController();
    request.current = controller;
    const timer = window.setTimeout(async () => {
      setStatus("loading");
      const timeout = window.setTimeout(() => controller.abort(), 6000);
      try {
        const response = await fetch("/api/link-title", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: parsed.href }),
          signal: controller.signal,
        });
        const data = response.ok ? await response.json() : null;
        if (!active || manual.current) return;
        if (typeof data?.title === "string" && data.title.trim()) {
          setTitle(data.title.trim().slice(0, 200));
          setStatus("suggested");
        } else setStatus("unavailable");
      } catch {
        if (active && !manual.current) setStatus("unavailable");
      } finally {
        window.clearTimeout(timeout);
      }
    }, 500);
    return () => {
      active = false;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [url]);
  return {
    title,
    status,
    editTitle: (value: string) => {
      manual.current = true;
      request.current?.abort();
      setTitle(value);
      setStatus("idle");
    },
  };
}
