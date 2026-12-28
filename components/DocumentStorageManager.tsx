"use client";
import { useRef, useState } from "react";
export function DocumentStorageManager() {
  const [files, setFiles] = useState<
    { pathname: string; size: number; uploadedAt: string }[] | null
  >(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const load = async () => {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/document-storage", { cache: "no-store" });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error);
      setFiles(json.files);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Review unavailable.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="rounded-2xl border border-line bg-white p-4 text-xs">
      <h4 className="font-semibold">Document storage retention</h4>
      <p className="mt-2 text-muted">
        Saved documents never become cleanup candidates just because you have not opened them.
        Removed attachments stay recoverable. Only unreferenced uploads older than 75 days can be
        reviewed; live records, Recycle Bin, and database backup references are protected. Cleanup
        is manual and rechecks references before deleting.
      </p>
      <button
        className="btn-theme mt-3 rounded-lg border border-line p-2"
        disabled={busy}
        onClick={() => void load()}
      >
        Review unused files
      </button>
      {files && (
        <>
          <p className="mt-2">
            {files.length} eligible files ·{" "}
            {Math.ceil(files.reduce((sum, file) => sum + file.size, 0) / 1024)} KB
          </p>
          <ul className="mt-2 max-h-40 overflow-auto">
            {files.slice(0, 100).map((file) => (
              <li key={file.pathname} className="break-all">
                {file.pathname.split("/").pop()} · {new Date(file.uploadedAt).toLocaleDateString()}
              </li>
            ))}
          </ul>
          <button
            disabled={busy || !files.length}
            className="btn-theme mt-2 rounded border border-line p-2"
            onClick={() => dialog.current?.showModal()}
          >
            Delete reviewed unused files
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="mt-2 text-red-700">
          {error}
        </p>
      )}
      <dialog
        ref={dialog}
        className="m-auto max-w-md rounded-2xl border border-line bg-white p-5 text-sm backdrop:bg-black/40"
      >
        <h4 className="font-semibold">Permanently delete unused files?</h4>
        <p className="mt-2">
          This permanently removes up to 100 reviewed files. This removes the original uploads.
          Encrypted attachment backup copies, if previously created, remain stored separately.
        </p>
        <div className="mt-4 flex gap-3">
          <button
            className="btn-theme rounded border border-line p-2"
            onClick={() => dialog.current?.close()}
          >
            Cancel
          </button>
          <button
            disabled={busy}
            className="btn-theme rounded border border-line p-2"
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                const response = await fetch("/api/document-storage", {
                  method: "DELETE",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    confirm: true,
                    paths: files?.slice(0, 100).map((file) => file.pathname),
                  }),
                });
                const json = await response.json();
                if (!response.ok) throw new Error(json.error);
                dialog.current?.close();
                await load();
              } catch (e) {
                setError(e instanceof Error ? e.message : "Cleanup failed.");
              } finally {
                setBusy(false);
              }
            }}
          >
            Permanently delete
          </button>
        </div>
      </dialog>
    </section>
  );
}
