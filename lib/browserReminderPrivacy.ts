export type ReminderPrivacy = { quiet: boolean; start: string; end: string; privateText: boolean };
export const defaultReminderPrivacy: ReminderPrivacy = {
  quiet: false,
  start: "22:00",
  end: "08:00",
  privateText: false,
};
export const reminderPrivacyKey = (email: string) =>
  `routino_reminder_privacy:${email.trim().toLowerCase()}`;
export function parseReminderPrivacy(raw: string | null): ReminderPrivacy {
  try {
    const v = JSON.parse(raw || "null");
    return v &&
      typeof v.quiet === "boolean" &&
      typeof v.privateText === "boolean" &&
      [v.start, v.end].every((t) => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t))
      ? { quiet: v.quiet, start: v.start, end: v.end, privateText: v.privateText }
      : { ...defaultReminderPrivacy };
  } catch {
    return { ...defaultReminderPrivacy };
  }
}
export function inReminderQuietHours(settings: ReminderPrivacy, now = new Date()) {
  if (!settings.quiet) return false;
  const time = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  return settings.start === settings.end || settings.start < settings.end
    ? (time >= settings.start && time < settings.end) || settings.start === settings.end
    : time >= settings.start || time < settings.end;
}
