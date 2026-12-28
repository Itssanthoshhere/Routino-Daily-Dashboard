"use client";
import { useRef, useState } from "react";
import type { QuickLink, Task } from "@/types/dashboard";
import { savedLinkKey } from "@/lib/savedLinks";
export function SavedLinkTask({
  link,
  tasks,
  onCreate,
  onOpen,
}: {
  link: QuickLink;
  tasks: Task[];
  onCreate: (task: Omit<Task, "id" | "checked" | "createdAt">) => void;
  onOpen: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const existing = tasks.find(
    (task) => task.link && savedLinkKey(task.link) === savedLinkKey(link.url),
  );
  return (
    <>
      <button
        type="button"
        className="btn-theme min-h-11 rounded-lg border border-line px-2.5 py-1.5 text-[11px]"
        onClick={() => {
          if (existing) {
            onOpen(existing.id);
            return;
          }
          setTitle(`Review: ${link.title}`);
          setDate("");
          dialog.current?.showModal();
        }}
      >
        {existing ? "Open linked task" : "Create task"}
      </button>
      <dialog
        ref={dialog}
        aria-label="Create task from saved link"
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-white p-5 text-ink backdrop:bg-black/40"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (existing) {
              dialog.current?.close();
              onOpen(existing.id);
              return;
            }
            if (!title.trim()) return;
            onCreate({
              title: title.trim(),
              link: link.url,
              meta: `Saved link: ${link.id}${link.subtitle ? ` · ${link.subtitle}` : ""}`,
              tags: link.readingTags,
              category: "personal",
              priority: false,
              inbox: !date,
              ...(date ? { dueDate: date } : {}),
            });
            dialog.current?.close();
          }}
        >
          <h3 className="font-semibold">Create task from saved link</h3>
          <p className="break-words text-xs text-muted">{link.url}</p>
          <label className="block text-xs">
            Task title
            <input
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line p-3 text-base sm:text-sm"
            />
          </label>
          <label className="block text-xs">
            Due date (optional)
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-line p-3"
            />
          </label>
          <p className="text-xs text-muted">
            The saved link and its review state stay unchanged. An undated task goes to Task inbox.
          </p>
          <div className="flex gap-2">
            <button
              autoFocus
              type="button"
              onClick={() => dialog.current?.close()}
              className="min-h-11 rounded-xl border border-line px-3 text-xs"
            >
              Cancel
            </button>
            <button className="min-h-11 rounded-xl bg-forest px-3 text-xs font-semibold text-white">
              Confirm task
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
