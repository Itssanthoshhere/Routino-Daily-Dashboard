import { isSubscriptionDate } from "@/lib/subscriptionValidation";
export type AssetIdentifier = { id: string; label: string; value: string; masked: boolean };
export type Depreciation = {
  method: "straight-line" | "declining-balance";
  cost: number;
  currency: "INR" | "USD" | "EUR" | "GBP";
  acquiredDate: string;
  lifeYears: number;
  residual: number;
  annualRate: number;
};
export function validAssetPlanning(record: Record<string, unknown>): boolean {
  const ids = record.identifiers;
  if (
    ids !== undefined &&
    (!Array.isArray(ids) ||
      ids.length > 20 ||
      new Set(ids.map((i) => i?.id)).size !== ids.length ||
      !ids.every(
        (i) =>
          i &&
          typeof i.id === "string" &&
          !!i.id &&
          typeof i.label === "string" &&
          !!i.label.trim() &&
          i.label.length <= 80 &&
          typeof i.value === "string" &&
          !!i.value.trim() &&
          i.value.length <= 200 &&
          typeof i.masked === "boolean",
      ))
  )
    return false;
  const value = record.depreciation as Depreciation | undefined;
  return (
    value === undefined ||
    (!!value &&
      ["straight-line", "declining-balance"].includes(value.method) &&
      ["INR", "USD", "EUR", "GBP"].includes(value.currency) &&
      [value.cost, value.residual, value.annualRate, value.lifeYears].every(Number.isFinite) &&
      value.cost > 0 &&
      value.residual >= 0 &&
      value.residual <= value.cost &&
      value.lifeYears >= 1 &&
      value.lifeYears <= 50 &&
      value.annualRate >= 0 &&
      value.annualRate <= 100 &&
      isSubscriptionDate(value.acquiredDate))
  );
}
export function depreciationValue(value: Depreciation, today: string) {
  if (!validAssetPlanning({ depreciation: value }) || !isSubscriptionDate(today)) return null;
  const years = Math.max(
    0,
    (Date.parse(`${today}T12:00:00Z`) - Date.parse(`${value.acquiredDate}T12:00:00Z`)) /
      86400000 /
      365.25,
  );
  const estimate =
    value.method === "straight-line"
      ? value.cost - (value.cost - value.residual) * Math.min(1, years / value.lifeYears)
      : value.cost * Math.pow(1 - value.annualRate / 100, years);
  return Math.round(Math.max(value.residual, estimate) * 100) / 100;
}
export function maskedIdentifier(value: string) {
  return value.length > 4
    ? `${"•".repeat(Math.min(12, value.length - 4))}${value.slice(-4)}`
    : "••••";
}
export function purchaseIsoDate(value: string) {
  const match = value.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (!match) return isSubscriptionDate(value) ? value : "";
  const month =
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(
      match[2].toLowerCase(),
    ) + 1;
  const date = `${match[3]}-${String(month).padStart(2, "0")}-${match[1].padStart(2, "0")}`;
  return isSubscriptionDate(date) ? date : "";
}
export async function assetLinkId(key: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
