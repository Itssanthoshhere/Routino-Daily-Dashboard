"use client";
import { useEffect, useState } from "react";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";
import type { SavedDocument } from "@/types/documents";
export function DocumentExpiry({
  document: doc,
  disabled,
  onChange,
}: {
  document: SavedDocument;
  disabled: boolean;
  onChange: (date: string | undefined) => void;
}) {
  const [date, setDate] = useState(doc.expiryDate || ""),
    [error, setError] = useState("");
  useEffect(() => setDate(doc.expiryDate || ""), [doc.expiryDate, doc.id]);
  return (
    <details className="my-2 rounded-lg border border-line p-2 text-xs">
      <summary className="min-h-11 cursor-pointer">
        Document expiry · {doc.expiryDate || "Not set"}
      </summary>
      <label className="block">
        Expiry for {doc.name}
        <input
          aria-label={`Expiry date for ${doc.name}`}
          type="date"
          value={date}
          disabled={disabled}
          onChange={(e) => {
            setDate(e.target.value);
            setError("");
          }}
          className="mt-1 min-h-11 w-full rounded-lg border border-line p-2"
        />
      </label>
      <p className="my-2 text-muted">
        Optional date for a certificate or document. Appears in the Reminders inbox; this does not
        expire or delete the stored file. Browser notifications are separate.
      </p>
      <button
        type="button"
        disabled={disabled}
        className="btn-theme min-h-11 rounded-lg border border-line px-3"
        onClick={() => {
          if (date && !isSubscriptionDate(date)) {
            setError("Choose a valid date.");
            return;
          }
          try {
            onChange(date || undefined);
            setError("");
          } catch {
            setError("Could not save the expiry date.");
          }
        }}
      >
        Save document expiry
      </button>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
