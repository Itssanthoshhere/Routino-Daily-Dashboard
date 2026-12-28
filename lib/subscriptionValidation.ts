import { validSubscriptionFollowUp } from "@/lib/subscriptionFollowUp";
import type { Subscription } from "@/types/subscriptions";

type RecordValue = Record<string, unknown>;
const record = (value: unknown): value is RecordValue =>
  !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === "string";
const amount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
export function isSubscriptionDate(value: unknown): value is string {
  if (!text(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
const optionalDate = (value: unknown) =>
  value === undefined || value === "" || isSubscriptionDate(value);

const cents = (value: number) => Math.round(value * 100);
export function validSharedExpense(
  value: unknown,
): value is import("@/lib/subscriptionPlanning").SharedExpense {
  const v = value as import("@/lib/subscriptionPlanning").SharedExpense | null;
  return (
    !!v &&
    typeof v.id === "string" &&
    !!v.id &&
    isSubscriptionDate(v.date) &&
    ["INR", "USD", "EUR", "GBP"].includes(v.currency) &&
    Number.isFinite(v.total) &&
    v.total > 0 &&
    Math.abs(cents(v.total) / 100 - v.total) < 1e-8 &&
    typeof v.paidBy === "string" &&
    !!v.paidBy.trim() &&
    v.paidBy.length <= 100 &&
    Array.isArray(v.shares) &&
    v.shares.length > 0 &&
    v.shares.length <= 50 &&
    v.shares.every(
      (s) =>
        !!s &&
        typeof s.person === "string" &&
        !!s.person.trim() &&
        s.person.length <= 100 &&
        Number.isFinite(s.amount) &&
        s.amount >= 0 &&
        Math.abs(cents(s.amount) / 100 - s.amount) < 1e-8 &&
        typeof s.settled === "boolean",
    ) &&
    new Set(v.shares.map((s) => s.person.trim().toLowerCase())).size === v.shares.length &&
    v.shares.some((s) => s.person.trim().toLowerCase() === v.paidBy.trim().toLowerCase()) &&
    v.shares.reduce((sum, s) => sum + cents(s.amount), 0) === cents(v.total)
  );
}

export function isSubscription(value: unknown): value is Subscription {
  if (!record(value) || !validSubscriptionFollowUp(value)) return false;
  if (
    value.sharedExpenses !== undefined &&
    (!Array.isArray(value.sharedExpenses) ||
      value.sharedExpenses.length > 500 ||
      !value.sharedExpenses.every(validSharedExpense) ||
      new Set(value.sharedExpenses.map((x) => x.id)).size !== value.sharedExpenses.length)
  )
    return false;
  if (
    value.renewalDecisionReason !== undefined &&
    (!text(value.renewalDecisionReason) || value.renewalDecisionReason.length > 1000)
  )
    return false;
  if (
    value.decisionHistory !== undefined &&
    (!Array.isArray(value.decisionHistory) ||
      value.decisionHistory.length > 200 ||
      new Set(value.decisionHistory.map((e) => e?.id)).size !== value.decisionHistory.length ||
      !value.decisionHistory.every(
        (e) =>
          record(e) &&
          text(e.id) &&
          e.id.length > 0 &&
          e.id.length <= 100 &&
          text(e.at) &&
          Number.isFinite(Date.parse(e.at)) &&
          new Date(e.at).toISOString() === e.at &&
          optionalDate(e.renewalDate) &&
          ["keep", "cancel", "later"].includes(String(e.decision)) &&
          text(e.reason) &&
          e.reason.length <= 1000,
      ))
  )
    return false;
  if (!optionalDate(value.renewalDecisionDate)) return false;
  if (
    value.documents !== undefined &&
    (!Array.isArray(value.documents) ||
      value.documents.length > 50 ||
      !value.documents.every(
        (doc) =>
          record(doc) &&
          (doc.expiryDate === undefined || isSubscriptionDate(doc.expiryDate)) &&
          text(doc.id) &&
          text(doc.name) &&
          doc.name.length <= 180 &&
          text(doc.uploadedAt) &&
          Number.isFinite(Date.parse(doc.uploadedAt)) &&
          ((text(doc.pathname) &&
            /^subscription-documents\/[0-9a-f]{64}\/[0-9a-f-]{36}$/.test(doc.pathname)) ||
            (text(doc.url) && /^https?:\/\//.test(doc.url))),
      ))
  )
    return false;
  if (
    value.reminderDaysBefore !== undefined &&
    (typeof value.reminderDaysBefore !== "number" || ![1, 3, 7].includes(value.reminderDaysBefore))
  )
    return false;
  if (
    value.statusHistory !== undefined &&
    (!Array.isArray(value.statusHistory) ||
      !value.statusHistory.every(
        (entry) =>
          record(entry) &&
          isSubscriptionDate(entry.date) &&
          ["active", "paused", "cancelled", "unconfirmed", "completed"].includes(
            String(entry.status),
          ),
      ))
  )
    return false;
  if (
    ![
      value.lastUsedDate,
      value.trialEndDate,
      value.cancellationDeadline,
      value.renewalTaskDate,
      value.renewalCalendarDate,
    ].every(optionalDate)
  )
    return false;
  if (
    !text(value.id) ||
    !value.id.trim() ||
    !text(value.name) ||
    !value.name.trim() ||
    !amount(value.amount)
  )
    return false;
  if (
    !["INR", "USD", "EUR", "GBP"].includes(String(value.currency)) ||
    !["monthly", "yearly", "quarterly", "unknown", "one-time", "bundled"].includes(
      String(value.cycle),
    ) ||
    !["active", "paused", "cancelled", "unconfirmed", "completed"].includes(String(value.status))
  )
    return false;
  if (
    !text(value.category) ||
    !text(value.notes) ||
    !text(value.renewalDate) ||
    !optionalDate(value.renewalDate) ||
    !optionalDate(value.startDate) ||
    !optionalDate(value.lastPaidDate) ||
    !optionalDate(value.bundleEndDate)
  )
    return false;
  if (
    value.renewalDecision !== undefined &&
    !["keep", "cancel", "later"].includes(String(value.renewalDecision))
  )
    return false;
  if (
    value.cancellationChecklist !== undefined &&
    (!Array.isArray(value.cancellationChecklist) ||
      value.cancellationChecklist.length > 50 ||
      !value.cancellationChecklist.every(
        (item) =>
          record(item) && text(item.id) && text(item.label) && typeof item.done === "boolean",
      ))
  )
    return false;
  if (
    value.priceHistory !== undefined &&
    (!Array.isArray(value.priceHistory) ||
      value.priceHistory.length > 500 ||
      !value.priceHistory.every(
        (entry) =>
          record(entry) &&
          isSubscriptionDate(entry.date) &&
          amount(entry.amount) &&
          ["INR", "USD", "EUR", "GBP"].includes(String(entry.currency)) &&
          ["monthly", "yearly", "quarterly", "unknown", "one-time", "bundled"].includes(
            String(entry.cycle),
          ),
      ))
  )
    return false;
  if (
    value.bundledSince !== undefined &&
    !(
      isSubscriptionDate(value.bundledSince) ||
      (text(value.bundledSince) && /^\d{4}-(0[1-9]|1[0-2])$/.test(value.bundledSince))
    )
  )
    return false;
  if (value.bundleRechargeId !== undefined && !text(value.bundleRechargeId)) return false;
  if (value.planName !== undefined && !text(value.planName)) return false;
  if (
    value.confirmedDetailsVersion !== undefined &&
    (!Number.isInteger(value.confirmedDetailsVersion) || Number(value.confirmedDetailsVersion) < 0)
  )
    return false;
  if (value.bundlePlan !== undefined) {
    const bundle = value.bundlePlan;
    if (
      !record(bundle) ||
      !text(bundle.provider) ||
      !amount(bundle.amount) ||
      !isSubscriptionDate(bundle.startDate) ||
      !isSubscriptionDate(bundle.endDate) ||
      bundle.endDate < bundle.startDate ||
      !Number.isInteger(bundle.validityDays) ||
      Number(bundle.validityDays) <= 0
    )
      return false;
  }
  if (
    value.payments !== undefined &&
    (!Array.isArray(value.payments) ||
      !value.payments.every(
        (payment) =>
          record(payment) &&
          isSubscriptionDate(payment.date) &&
          amount(payment.amount) &&
          text(payment.journal) &&
          text(payment.rowId) &&
          text(payment.notes) &&
          (payment.journalEvidence === undefined ||
            (record(payment.journalEvidence) &&
              text(payment.journalEvidence.journal) &&
              /^20\d{2}(?:-fampay)?$/.test(payment.journalEvidence.journal) &&
              text(payment.journalEvidence.rowId) &&
              !!payment.journalEvidence.rowId.trim() &&
              payment.journalEvidence.rowId.length <= 500)),
      ))
  )
    return false;
  if (
    value.billingHistory !== undefined &&
    (!Array.isArray(value.billingHistory) ||
      !value.billingHistory.every(
        (invoice) =>
          record(invoice) &&
          isSubscriptionDate(invoice.date) &&
          isSubscriptionDate(invoice.periodStart) &&
          isSubscriptionDate(invoice.periodEnd) &&
          invoice.periodEnd >= invoice.periodStart &&
          amount(invoice.amount) &&
          amount(invoice.subtotal) &&
          amount(invoice.tax) &&
          text(invoice.source),
      ))
  )
    return false;
  return true;
}

export function isSubscriptionList(value: unknown): value is Subscription[] {
  return (
    Array.isArray(value) &&
    value.every(isSubscription) &&
    new Set(value.map((subscription) => subscription.id)).size === value.length
  );
}
