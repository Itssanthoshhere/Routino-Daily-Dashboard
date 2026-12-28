"use client";
import { useContext, useEffect, useRef, useState } from "react";
import { AccountStorageContext, useAccountStorage } from "@/components/AccountStorage";
import { defaultSavedLinkView, parseSavedLinkView, type SavedLinkView } from "@/lib/savedLinkView";
export function useSavedLinkView() {
  const account = useContext(AccountStorageContext),
    storage = useAccountStorage();
  const [view, setView] = useState<SavedLinkView>({ ...defaultSavedLinkView });
  const [error, setError] = useState("");
  const current = useRef({ account, view });
  useEffect(() => {
    let restored = { ...defaultSavedLinkView };
    try {
      restored = parseSavedLinkView(storage.getItem("routino_saved_link_view"));
      setError("");
    } catch {
      setError("Saved view could not be loaded on this browser.");
    }
    current.current = { account, view: restored };
    setView(restored);
  }, [account]);
  const updateView = (patch: Partial<SavedLinkView>, persist = true) => {
    const next = {
      ...(current.current.account === account ? current.current.view : defaultSavedLinkView),
      ...patch,
    };
    current.current = { account, view: next };
    setView(next);
    if (persist)
      try {
        storage.setItem("routino_saved_link_view", JSON.stringify(next));
        setError("");
      } catch {
        setError("View changed, but could not be remembered on this browser.");
      }
  };
  return { view, updateView, error };
}
