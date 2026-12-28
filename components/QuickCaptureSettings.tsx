"use client";
import { useContext, useState } from "react";
import { ArrowUp, ArrowDown, Settings2 } from "lucide-react";
import { useWorkspacePreferences } from "@/components/WorkspacePreferences";
import { AccountStorageContext } from "@/components/AccountStorage";
import {
  defaultQuickCapture,
  quickCaptureActions,
  quickCapturePreference,
  reorderQuickCapture,
  validQuickCapturePreference,
  type QuickCapturePreference,
} from "@/lib/quickCapturePreferences";

export function QuickCaptureSettings() {
  const { records, save } = useWorkspacePreferences();
  const account = useContext(AccountStorageContext);
  const current = quickCapturePreference(records);
  const currentSnapshot = JSON.stringify(
    records.find((record) => record.id === "quick-capture") || null,
  );
  const [draft, setDraft] = useState<{ value: QuickCapturePreference; baseline: string } | null>(
    null,
  );
  const [message, setMessage] = useState("");
  const stale = draft && draft.baseline !== currentSnapshot;
  const button =
    "btn-theme rounded-lg border border-line bg-white px-3 py-2 text-xs disabled:opacity-40";
  return (
    <section aria-label="Quick Capture settings" className="mt-3 border-t border-line pt-3">
      <button
        type="button"
        className="btn-theme-quiet inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] text-muted"
        aria-expanded={!!draft}
        onClick={() => {
          setMessage("");
          setDraft(
            draft
              ? null
              : {
                  value: { ...current, order: [...current.order], hidden: [...current.hidden] },
                  baseline: currentSnapshot,
                },
          );
        }}
      >
        <Settings2 size={13} aria-hidden="true" />
        {draft ? "Close customisation" : "Customise Quick Capture"}
      </button>
      {draft && (
        <div className="mt-2 rounded-xl border border-line bg-white p-3">
          <p className="text-xs text-muted">
            The first visible action opens by default. Hide actions you rarely use; at least one
            must stay visible.
          </p>
          <ol className="mt-2 divide-y divide-line">
            {draft.value.order.map((id, index) => {
              const label = quickCaptureActions.find((action) => action.id === id)!.label;
              return (
                <li key={id} className="flex items-center justify-between gap-2 py-2 text-xs">
                  <label className="flex min-w-0 items-center gap-2">
                    <input
                      type="checkbox"
                      aria-label={`Show ${label}`}
                      checked={!draft.value.hidden.includes(id)}
                      disabled={
                        !!stale ||
                        (!draft.value.hidden.includes(id) &&
                          draft.value.hidden.length === draft.value.order.length - 1)
                      }
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          value: {
                            ...draft.value,
                            hidden: event.target.checked
                              ? draft.value.hidden.filter((value) => value !== id)
                              : [...draft.value.hidden, id],
                          },
                        })
                      }
                    />
                    <span>{label}</span>
                  </label>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      className={button}
                      disabled={!!stale || index === 0}
                      aria-label={`Move ${label} up`}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          value: {
                            ...draft.value,
                            order: reorderQuickCapture(draft.value.order, id, -1),
                          },
                        })
                      }
                    >
                      <ArrowUp size={13} />
                    </button>
                    <button
                      type="button"
                      className={button}
                      disabled={!!stale || index === draft.value.order.length - 1}
                      aria-label={`Move ${label} down`}
                      onClick={() =>
                        setDraft({
                          ...draft,
                          value: {
                            ...draft.value,
                            order: reorderQuickCapture(draft.value.order, id, 1),
                          },
                        })
                      }
                    >
                      <ArrowDown size={13} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
          {stale && (
            <p role="alert" className="mt-2 text-xs text-amber-800">
              Settings changed elsewhere. Close and reopen customisation to review the latest order.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className={button}
              disabled={!!stale || !validQuickCapturePreference(draft.value)}
              onClick={() => {
                try {
                  if (currentSnapshot !== draft.baseline)
                    throw new Error("Settings changed. Reopen customisation.");
                  save([...records.filter((record) => record.id !== "quick-capture"), draft.value]);
                  setDraft(null);
                  setMessage(
                    account
                      ? "Layout updated. Check sync status to confirm it is saved to your account."
                      : "Layout saved on this browser. Sign in to sync it across devices.",
                  );
                } catch {
                  setMessage(
                    "Layout was not saved. Check browser storage and sync status, then try again.",
                  );
                }
              }}
            >
              Save layout
            </button>
            <button
              type="button"
              className={button}
              disabled={!!stale}
              onClick={() =>
                setDraft({
                  ...draft,
                  value: {
                    ...defaultQuickCapture,
                    order: [...defaultQuickCapture.order],
                    hidden: [],
                  },
                })
              }
            >
              Restore defaults
            </button>
            <button
              type="button"
              className={button}
              onClick={() => {
                setDraft(null);
                setMessage("");
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
      {message && (
        <p role="status" className="mt-2 text-xs text-muted">
          {message}
        </p>
      )}
      <p className="mt-1 text-[10px] text-muted">
        Saved locally first. Signed-in layouts use account sync across devices. Hiding an action
        keeps its data.
      </p>
    </section>
  );
}
