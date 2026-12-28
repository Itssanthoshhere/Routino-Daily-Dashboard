import { purchaseIsoDate } from "@/lib/assetPlanning";
import { assetDocumentKey } from "@/lib/assetDocuments";
import type { TrackerPurchase } from "@/types/trackers";
import type { LibraryDocument } from "@/lib/documentLibrary";
import type { TrackerExpenseJournal } from "@/types/trackers";
import { journalMonth } from "@/lib/journalMonth";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
import {
  emptySearchFilters,
  matchesSearchFilters,
  searchDate,
  type SearchFilters,
} from "@/lib/searchFilters";
import { isReadingLink, readingStatus } from "@/lib/noteOrganization";
import { isEncryptedPayload } from "@/lib/crypto";
import type { KeepNote, QuickLink } from "@/types/dashboard";
import type { Subscription } from "@/types/subscriptions";
import type { AirtelRecharge } from "@/types/airtel";

export type WorkspaceSearchResult = {
  id: string;
  title: string;
  detail: string;
  journalKey?: string;
  expenseId?: string;
  amount?: number;
  kind: "note" | "subscription" | "recharge" | "saved" | "expense" | "document" | "asset";
};
export function searchWorkspace(
  query: string,
  notes: KeepNote[],
  subscriptions: Subscription[],
  recharges: AirtelRecharge[],
  filters: SearchFilters = emptySearchFilters,
  links: QuickLink[] = [],
  journals: Record<string, TrackerExpenseJournal> = {},
  documents: LibraryDocument[] = [],
  assets: TrackerPurchase[] = [],
): WorkspaceSearchResult[] {
  const tokens = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length && filters === emptySearchFilters) return [];
  const rows: (WorkspaceSearchResult & {
    date?: string;
    tags?: string[];
    status?: string;
    attachment?: boolean;
  })[] = [
    ...assets.map((asset) => ({
      id: assetDocumentKey(asset),
      title: [asset.product, asset.model].filter(Boolean).join(" · "),
      detail: [asset.brand, asset.seller, asset.orderDate, asset.deliveryDate]
        .filter(Boolean)
        .join(" · "),
      date: purchaseIsoDate(asset.orderDate) || undefined,
      kind: "asset" as const,
    })),
    ...documents.map((row) => ({
      id: row.id,
      title: row.document.name,
      detail: `${row.owner} · ${row.context} · ${row.kind}`,
      date: searchDate(Date.parse(row.document.uploadedAt)),
      attachment: true,
      kind: "document" as const,
    })),
    ...Object.entries(journals).flatMap(([key, journal]) =>
      journal.expenses.map((expense) => {
        const month = journalMonth(expense),
          day = expense.day;
        const candidate =
          month && day
            ? `${expense.year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
            : expense.dateStr;
        return {
          id: JSON.stringify([key, expense.id]),
          journalKey: key,
          expenseId: expense.id,
          amount: expense.amount,
          title: expense.item,
          detail: `${journal.title} · ${expense.dateStr} · ${expense.category} · ₹${expense.amount} ${expense.income ? `Income ${expense.income}` : ""} · ${expense.notes || ""}`,
          date: isSubscriptionDate(candidate) ? candidate : undefined,
          tags: [expense.category],
          kind: "expense" as const,
        };
      }),
    ),
    ...links.filter(isReadingLink).map((link) => ({
      id: link.id,
      title: link.title,
      detail: [
        link.subtitle,
        link.url,
        link.readingCollection || "",
        ...(link.readingTags || []),
      ].join(" "),
      date: searchDate(link.savedAt),
      tags: link.readingTags,
      status: readingStatus(link),
      kind: "saved" as const,
    })),
    // Never index encrypted text, including ciphertext or locked note titles.
    ...notes
      .filter((note) => !note.isEncrypted && !isEncryptedPayload(note.content))
      .map((note) => ({
        id: note.id,
        title: note.title || "Untitled note",
        detail: [note.content, ...(note.checklist || []).map((item) => item.text)].join(" "),
        date: searchDate(note.updatedAt),
        status: note.pinned ? "pinned" : "unpinned",
        attachment: !!(note.imageUrl || note.images?.length),
        kind: "note" as const,
      })),
    ...subscriptions.map((item) => ({
      id: item.id,
      title: item.name,
      detail: `${item.planName || ""} ${item.amount} ${item.currency} ${item.category} ${item.notes} ${item.renewalDate} ${item.status}`,
      date: item.renewalDate,
      tags: [item.category],
      status: item.status,
      attachment: !!item.documents?.length,
      kind: "subscription" as const,
    })),
    ...recharges.map((item) => ({
      id: item.id,
      title: `Airtel · ${item.amount} · ${item.date}`,
      detail: `${item.notes} ${item.method || ""} ${item.kind} ${item.status || "success"}`,
      date: item.date,
      tags: [item.kind],
      status: item.status || "success",
      kind: "recharge" as const,
    })),
  ];
  return rows.filter(
    (row) =>
      matchesSearchFilters(row, filters) &&
      tokens.every((token) => `${row.title} ${row.detail}`.toLocaleLowerCase().includes(token)),
  );
}

/** Sum matched journal rows only; never write or substitute for Summary-sheet totals. */
export function matchingExpenseTotals(results: WorkspaceSearchResult[]) {
  const expenses = results.filter((row) => row.kind === "expense");
  const amounts = expenses.filter(
    (row) => typeof row.amount === "number" && Number.isFinite(row.amount),
  );
  return {
    count: expenses.length,
    total: Math.round(amounts.reduce((sum, row) => sum + row.amount!, 0) * 100) / 100,
    missingAmounts: expenses.length - amounts.length,
  };
}
