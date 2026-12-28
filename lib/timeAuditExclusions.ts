/** Shared by live Time Audit and the persisted archive's eligibility queries. */
export const AUDIT_TITLE_EXCLUSIONS = ["birthday", "b'day", "bday", "anniversary", "holiday"];
export const AUDIT_CALENDAR_EXCLUSIONS = [
  "holiday",
  "birthday",
  "anniversar",
  "addressbook#contacts",
];
export function excludedAuditCalendar(id: string, name: string) {
  const text = (id + " " + name).toLowerCase();
  return AUDIT_CALENDAR_EXCLUSIONS.some((word) => text.includes(word));
}
export function isHolidayOrBirthday(title: string, calendarSummary?: string, isAllDay?: boolean) {
  return (
    !!isAllDay ||
    AUDIT_TITLE_EXCLUSIONS.some((word) => (title || "").toLowerCase().includes(word)) ||
    excludedAuditCalendar("", calendarSummary || "")
  );
}
