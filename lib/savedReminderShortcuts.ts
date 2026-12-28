import { isSubscriptionDate } from "@/lib/subscriptionValidation";
/** Date-only arithmetic avoids UTC/local-midnight shifts and always postpones snoozes. */
export function savedReminderShortcut(today: string, choice: "tomorrow" | "weekend"): string {
  if (!isSubscriptionDate(today)) throw new Error("Choose a valid current date.");
  const date = new Date(`${today}T12:00:00Z`),
    day = date.getUTCDay();
  date.setUTCDate(
    date.getUTCDate() + (choice === "tomorrow" ? 1 : day === 6 ? 1 : day === 0 ? 6 : 6 - day),
  );
  return date.toISOString().slice(0, 10);
}
