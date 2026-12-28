import type { Task } from "@/types/dashboard";
import type { Subscription } from "@/types/subscriptions";
import type { AssetRecords } from "@/types/assets";
import type { AssetDocuments, SavedDocument } from "@/types/documents";
import type { UnifiedReminder } from "@/lib/unifiedReminders";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export function documentExpiryReminders(
  tasks: Task[],
  subscriptions: Subscription[],
  assets: AssetRecords,
  documents: AssetDocuments,
  today: string,
  daysAhead = 30,
): UnifiedReminder[] {
  const end = new Date(`${today}T12:00:00Z`);
  end.setUTCDate(end.getUTCDate() + daysAhead);
  const start = new Date(`${today}T12:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 30);
  const rows: UnifiedReminder[] = [];
  const add = (
    docs: SavedDocument[] | undefined,
    owner: string,
    target: UnifiedReminder["target"],
    ids: Partial<UnifiedReminder>,
    key: string,
  ) => {
    for (const doc of docs || [])
      if (
        isSubscriptionDate(doc.expiryDate) &&
        doc.expiryDate >= start.toISOString().slice(0, 10) &&
        doc.expiryDate <= end.toISOString().slice(0, 10)
      )
        rows.push({
          id: `document-expiry:${key}:${doc.id}`,
          title: `${doc.name} · Expiry`,
          date: doc.expiryDate,
          kind: "expiry",
          target,
          ...ids,
          detail: `${owner} · Review this document on its source record. The file is retained.`,
        });
  };
  for (const task of tasks)
    add(task.documents, task.title, "tasks", { taskId: task.id }, `task:${task.id}`);
  for (const plan of subscriptions)
    add(
      plan.documents,
      plan.name,
      "subscriptions",
      { subscriptionId: plan.id },
      `subscription:${plan.id}`,
    );
  for (const [key, docs] of Object.entries(documents))
    add(docs, "Saved asset", "purchases", { assetKey: key }, `asset:${key}`);
  for (const [key, record] of Object.entries(assets)) {
    for (const service of record.services || [])
      add(
        service.documents,
        service.title,
        "purchases",
        { assetKey: key },
        `service:${key}:${service.id}`,
      );
    for (const claim of record.claims || [])
      add(claim.documents, claim.title, "purchases", { assetKey: key }, `claim:${key}:${claim.id}`);
  }
  return rows;
}
