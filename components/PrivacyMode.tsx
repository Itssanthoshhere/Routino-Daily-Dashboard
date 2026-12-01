"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { EyeOff, ShieldCheck } from "lucide-react";

const PrivacyContext = createContext<(() => void) | null>(null);

/** A visual shield only: children remain mounted so unsaved drafts survive. */
export function PrivacyModeProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const enable = useCallback(() => {
    if (!dialog.current || dialog.current.open) return;
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // Capture native return-focus before hiding/inerting the underlying editor.
    dialog.current.showModal();
    setEnabled(true);
  }, []);

  useEffect(() => {
    const shortcut = (event: KeyboardEvent) => {
      if (event.altKey && event.shiftKey && event.code === "KeyP" && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        event.stopImmediatePropagation();
        enable();
      }
    };
    window.addEventListener("keydown", shortcut, true);
    return () => window.removeEventListener("keydown", shortcut, true);
  }, [enable]);

  const reveal = () => {
    // Mobile Safari requires input focus within the user's click, not a later effect.
    // Commit visibility/inert changes before asking the native dialog to restore focus.
    flushSync(() => setEnabled(false));
    if (dialog.current?.open) dialog.current.close();
    // Best effort: WebKit may require a fresh tap to resume editing a text field.
    if (previousFocus.current?.isConnected) previousFocus.current.focus({ preventScroll: true });
  };

  return <PrivacyContext.Provider value={enable}>
    <div data-privacy-hidden={enabled ? "true" : undefined} inert={enabled || undefined} aria-hidden={enabled || undefined}>{children}</div>
    <dialog ref={dialog} data-privacy-screen aria-labelledby="privacy-screen-title" aria-describedby="privacy-screen-description"
      onClose={() => setEnabled(false)} onCancel={event => event.preventDefault()} onKeyDown={event => event.stopPropagation()}
      className="fixed inset-0 m-0 h-[100dvh] max-h-none w-screen max-w-none border-0 bg-[#f7f7f2] p-6 text-ink backdrop:bg-[#f7f7f2]">
      <div className="flex min-h-full flex-col items-center justify-center text-center">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-forest/10 text-forest"><ShieldCheck size={30} aria-hidden="true" /></span>
        <h1 id="privacy-screen-title" className="mt-5 text-xl font-bold">Your workspace is hidden</h1>
        <p id="privacy-screen-description" className="mt-2 max-w-sm text-sm text-muted">Privacy mode is on. Your place and open drafts are kept. Reveal your workspace when you’re ready.</p>
        <button type="button" className="mt-6 min-h-11 rounded-xl bg-forest px-5 py-3 text-sm font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-forest" onClick={reveal}>Reveal workspace</button>
        <p className="mt-5 max-w-sm text-xs text-muted">Visual protection for this open tab. Reloading ends privacy mode. Downloads and system notifications are not hidden.</p>
      </div>
    </dialog>
  </PrivacyContext.Provider>;
}

export function PrivacyModeToggle() {
  const enable = useContext(PrivacyContext);
  if (!enable) return null;
  return <button type="button" aria-label="Enable privacy mode" aria-keyshortcuts="Alt+Shift+P" title="Hide workspace · Alt+Shift+P"
    className="min-h-9 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-ink hover:bg-[#f1f3ed]" onClick={enable}>
    <EyeOff size={14} className="mr-1.5 inline" aria-hidden="true" />Privacy
  </button>;
}
