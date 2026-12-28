// Nested tracker collections are addressed independently while their other
// properties remain in the parent field.
export const nestedDeltaFields: Record<string, readonly string[]> = {
  manualTrackerRecords: ["expenses", "readings"],
  airtel: ["records", "planHistory", "familyMembers"],
};
export const trackerDeltaFields = [
  "subscriptions",
  "airtel",
  "subscriptionJournalImported",
  "manualTrackerRecords",
  "assetRecords",
  "assetDocuments",
  "trackerRevision",
] as const;
export const recordDeltaFields = [
  "tasks",
  "customEvents",
  "quickLinks",
  "habits",
  "notes",
  "workspacePreferences",
  "subscriptionBudgets",
  "focusRecords",
  "taskTemplates",
  "subscriptions",
  "manualTrackerRecords.expenses",
  "manualTrackerRecords.readings",
  "airtel.records",
  "airtel.planHistory",
  "airtel.familyMembers",
];
