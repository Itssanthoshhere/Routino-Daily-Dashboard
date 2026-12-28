"use client";
import { NoteComparison } from "@/components/NoteComparison";
import { useEffect, useRef, useState } from "react";
import type { KeepNote, KeepNoteChecklistItem } from "@/types/dashboard";
import type { NoteVersion } from "@/lib/noteVersions";
import { decryptPayload } from "@/lib/crypto";
export type RestoredNoteText = {
  title?: string;
  text: string;
  checklist?: KeepNoteChecklistItem[];
  images?: string[];
  imageUrl?: string;
};
export function NoteVersionHistory({
  note,
  pin,
  current,
  onRestore,
}: {
  note: KeepNote;
  pin: string | null;
  current: RestoredNoteText;
  onRestore: (value: RestoredNoteText) => Promise<void>;
}) {
  const [preview, setPreview] = useState<{ version: NoteVersion; value: RestoredNoteText } | null>(
      null,
    ),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    generation.current++;
    setPreview(null);
    setBusy(false);
    return () => {
      generation.current++;
    };
  }, [note.id, pin, note.isEncrypted]);
  return (
    <details className="my-3 rounded-xl border border-line bg-white/70 p-3 text-xs">
      <summary className="min-h-8 cursor-pointer font-semibold">
        Version history · {note.versions?.length || 0}
      </summary>
      <p className="mt-2 text-[10px] text-muted">
        Earlier edits recorded from now on, up to 20 versions within 500 KB. Oversized snapshots are
        skipped. Lock changes clear history; encrypted versions stay encrypted. Previewing never
        saves.
      </p>
      {note.versions?.length ? (
        <ul className="mt-2 max-h-40 overflow-auto">
          {[...note.versions].reverse().map((version) => (
            <li key={version.id}>
              <button
                disabled={busy}
                type="button"
                className="btn-theme my-1 min-h-11 rounded-lg border border-line p-2"
                onClick={async () => {
                  const token = ++generation.current;
                  setBusy(true);
                  setMessage("");
                  try {
                    const value: RestoredNoteText = version.isEncrypted
                      ? JSON.parse(await decryptPayload(version.content, pin || ""))
                      : { ...version, text: version.content };
                    if (token !== generation.current) return;
                    if (
                      typeof value.text !== "string" ||
                      (value.title !== undefined && typeof value.title !== "string") ||
                      (value.imageUrl !== undefined && typeof value.imageUrl !== "string") ||
                      (value.checklist !== undefined &&
                        (!Array.isArray(value.checklist) ||
                          !value.checklist.every(
                            (item) =>
                              item &&
                              typeof item.id === "string" &&
                              typeof item.text === "string" &&
                              typeof item.done === "boolean",
                          ))) ||
                      (value.images !== undefined &&
                        (!Array.isArray(value.images) ||
                          !value.images.every((image) => typeof image === "string")))
                    )
                      throw new Error("Invalid version payload");
                    setPreview({ version, value });
                  } catch {
                    if (token === generation.current)
                      setMessage("This version could not be opened with the current PIN.");
                  } finally {
                    if (token === generation.current) setBusy(false);
                  }
                }}
              >
                Preview {new Date(version.at).toLocaleString()}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted">No earlier versions recorded.</p>
      )}
      {preview && (
        <section
          aria-label="Note version preview"
          className="mt-2 rounded-lg border border-line p-3"
        >
          <NoteComparison current={current} selected={preview.value} />
          <p className="font-semibold">{preview.value.title || note.title}</p>
          <pre className="my-2 max-h-40 overflow-auto whitespace-pre-wrap break-words font-sans text-xs">
            {preview.value.text}
          </pre>
          {preview.value.checklist?.map((item) => (
            <p key={item.id}>
              {item.done ? "✓" : "○"} {item.text}
            </p>
          ))}
          <p className="mt-2 text-[10px] text-muted">
            This replaces the current editor text, checklist and image references. The current draft
            saves first; the normal autosave and Undo flow applies.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              disabled={busy}
              type="button"
              className="btn-theme min-h-11 rounded-lg border border-line p-2"
              onClick={() => setPreview(null)}
            >
              Cancel version preview
            </button>
            <button
              disabled={busy}
              type="button"
              className="btn-theme min-h-11 rounded-lg border border-line p-2"
              onClick={async () => {
                setBusy(true);
                try {
                  await onRestore(preview.value);
                  setPreview(null);
                  setMessage("Version loaded into the editor. Check save status.");
                } catch {
                  setMessage("Restore could not complete. Current changes were preserved.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Use this version in editor
            </button>
          </div>
        </section>
      )}
      <p role="status" className="mt-2">
        {message}
      </p>
    </details>
  );
}
