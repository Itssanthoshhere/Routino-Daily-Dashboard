"use client";
import { createContext, useContext } from "react";
export const FinanceDisplayContext = createContext(false);
export function useFinanceDisplay() {
  const hidden = useContext(FinanceDisplayContext);
  return {
    hidden,
    money: (value: number | null) =>
      hidden
        ? "Hidden"
        : value === null
          ? "Unavailable"
          : new Intl.NumberFormat("en-IN", {
              style: "currency",
              currency: "INR",
              maximumFractionDigits: 2,
            }).format(value),
    decimal: (value: number | null) =>
      hidden
        ? "Hidden"
        : value === null
          ? "—"
          : new Intl.NumberFormat("en-IN", { maximumFractionDigits: 6 }).format(value),
  };
}
