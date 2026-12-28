"use client";
import type { KeepNote, Task } from "@/types/dashboard";
import { hasMeetingAction, meetingActionKey } from "@/lib/meetingActions";

export function MeetingFollowUps({
  notes,
  tasks,
  onOpenNote,
  onOpenTask,
  onCreateTask,
}: {
  notes: KeepNote[];
  tasks: Task[];
  onOpenNote: (note: KeepNote) => void;
  onOpenTask: (task: Task) => void;
  onCreateTask: (note: KeepNote, text: string, id: string) => void;
}) {
  const actions = notes
    .filter((note) => note.meetingEventId && !note.isEncrypted)
    .flatMap((note) =>
      (note.checklist || [])
        .filter((item) => !item.done)
        .map((item) => ({
          note,
          item,
          task: tasks.find(
            (task) =>
              task.meetingActionKey === meetingActionKey(note.id, item.id) ||
              task.meta === `Meeting note: ${note.id} · Action: ${item.id}`,
          ),
        })),
    )
    .filter((action) => !action.task?.checked && !action.task?.skipped);
  return (
    <section className="overview-standard-card rounded-2xl border border-line bg-white p-5 shadow-card">
      <h3 className="text-sm font-semibold">Meeting follow-ups</h3>
      <p className="mt-1 text-xs text-muted">Unfinished actions from unencrypted meeting notes.</p>
      {!actions.length && <p className="mt-3 text-xs text-muted">No unfinished meeting actions.</p>}
      <ul
        aria-label="Meeting follow-up actions"
        tabIndex={0}
        className="overview-card-scroll mt-3 space-y-2"
      >
        {actions.map(({ note, item, task }) => (
          <li
            key={meetingActionKey(note.id, item.id)}
            className="rounded-xl border border-line p-3 text-xs"
          >
            <p className="font-semibold">{item.text}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button className="text-forest underline" onClick={() => onOpenNote(note)}>
                {note.title}
              </button>
              {task ? (
                <button
                  className="btn-theme rounded border border-line px-2 py-1"
                  onClick={() => onOpenTask(task)}
                >
                  Open task
                </button>
              ) : (
                <button
                  className="btn-theme rounded border border-line px-2 py-1"
                  disabled={hasMeetingAction(tasks, note.id, item.id)}
                  onClick={() => onCreateTask(note, item.text, item.id)}
                >
                  Create task
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
