import type { DashboardEvent } from "@/types/dashboard";
const attempts = new Map<string, string>();
const pending = new Map<string, Promise<{ event: DashboardEvent }>>();
/** One ID per attempt, retained after uncertain failures and cleared on success.
 * A later intentional booking (including after deletion) receives a fresh ID. */
export function postFocusCalendarEvent(
  account: string | null,
  intent: string,
  payload: Record<string, unknown>,
): Promise<{ event: DashboardEvent }> {
  const key = `routino_focus_request:${JSON.stringify([account?.trim().toLowerCase(), intent])}`;
  const running = pending.get(key);
  if (running) return running;
  let id = attempts.get(key);
  try {
    id ||= sessionStorage.getItem(key) || undefined;
  } catch {}
  id ||= crypto.randomUUID();
  attempts.set(key, id);
  try {
    sessionStorage.setItem(key, id);
  } catch {}
  const request = (async () => {
    const response = await fetch("/api/calendar/focus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, idempotencyKey: id }),
    });
    const result = await response.json();
    if (!response.ok || !result.event?.id)
      throw new Error(result.error || "Could not create Google Calendar event. Retry safely.");
    attempts.delete(key);
    try {
      sessionStorage.removeItem(key);
    } catch {}
    return result as { event: DashboardEvent };
  })();
  pending.set(key, request);
  // A finally wrapper clears only this in-flight operation, while preserving its failed ID.
  return request.finally(() => {
    if (pending.get(key) === request) pending.delete(key);
  });
}
