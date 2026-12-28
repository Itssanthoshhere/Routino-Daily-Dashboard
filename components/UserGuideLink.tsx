"use client";
import { BookOpen, ArrowUpRight } from "lucide-react";
export const USER_GUIDE_URL =
  "https://github.com/Itssanthoshhere/Routino-Daily-Dashboard/blob/main/docs/user-guide.md";
export function UserGuideLink({ onOpen }: { onOpen?: () => void }) {
  return (
    <a
      href={USER_GUIDE_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onOpen}
      className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs text-[#77827b] transition hover:bg-[#f1f3ed] hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest"
    >
      <BookOpen size={16} aria-hidden="true" />
      <span className="min-w-0 flex-1">Help &amp; User Guide</span>
      <ArrowUpRight size={13} aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
