"use client";
import { useEffect, useRef } from "react";
import type { Habit } from "@/types/dashboard";
import { TypingPracticePanel } from "./TypingPracticePanel";
export function TypingPracticeDialog({
  habit,
  today,
  onChange,
  onClose,
  returnFocus,
}: {
  returnFocus: HTMLElement | null;
  habit: Habit;
  today: string;
  onChange: (updates: Partial<Habit>) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      returnFocus?.focus();
    };
  }, [returnFocus]);
  return (
    <dialog
      ref={ref}
      aria-labelledby="typing-tools-title"
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const rect = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
          )
            onClose();
        }
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-24px)] max-w-4xl overflow-y-auto rounded-2xl border border-line bg-white p-4 text-ink shadow-xl backdrop:bg-black/40 sm:p-6"
    >
      <div className="sticky -top-4 z-10 -mx-4 -mt-4 mb-4 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3 sm:-top-6 sm:-mx-6 sm:-mt-6 sm:px-6">
        <h3 id="typing-tools-title" className="text-base font-semibold">
          Typing practice tools
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs"
        >
          Close practice tools
        </button>
      </div>
      <TypingPracticePanel habit={habit} today={today} onChange={onChange} />
    </dialog>
  );
}
