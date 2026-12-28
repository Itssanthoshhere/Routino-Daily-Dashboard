"use client";
import { useMemo, useState, type ReactNode } from "react";
import type { TimeAuditCategory } from "@/types/dashboard";
import {
  buildAuditRuleBatch,
  setAuditWholeWordRule,
  type AuditRuleDraft,
} from "@/lib/auditRuleDrafts";
import { summarizeTimeAuditChanges, timeAuditKeywordOverlaps } from "@/lib/timeAuditPreferences";
const button =
  "min-h-10 rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-forest disabled:opacity-40";
const field = "min-h-10 w-full rounded-xl border border-line bg-white p-2 text-sm";
export function AuditRuleWorkbench({
  categories,
  disabled,
  onSave,
  onBusy,
  renderImpact,
}: {
  categories: TimeAuditCategory[];
  disabled: boolean;
  onSave: (categories: TimeAuditCategory[]) => Promise<void>;
  onBusy: (busy: boolean) => void;
  renderImpact: (after: TimeAuditCategory[]) => ReactNode;
}) {
  const [phrases, setPhrases] = useState(""),
    [categoryId, setCategoryId] = useState(""),
    [drafts, setDrafts] = useState<AuditRuleDraft[]>([]),
    [selectedCategory, setSelectedCategory] = useState(""),
    [keyword, setKeyword] = useState(""),
    [wordDraft, setWordDraft] = useState<boolean | null>(null),
    [error, setError] = useState(""),
    [message, setMessage] = useState("");
  const batch = useMemo(() => {
    try {
      return drafts.length
        ? { categories: buildAuditRuleBatch(categories, drafts), error: "" }
        : { categories: null, error: "" };
    } catch (e) {
      return { categories: null, error: e instanceof Error ? e.message : "Invalid draft" };
    }
  }, [categories, drafts]);
  const conflictDraft = useMemo(() => {
    try {
      return wordDraft === null
        ? null
        : setAuditWholeWordRule(categories, selectedCategory, keyword, wordDraft);
    } catch {
      return null;
    }
  }, [categories, selectedCategory, keyword, wordDraft]);
  const shared = useMemo(() => timeAuditKeywordOverlaps(categories), [categories]);
  const selected = categories.find((c) => c.id === selectedCategory);
  const options = categories.filter((c) => c.id !== "other" && c.name.toLowerCase() !== "other");
  const existingWord = !!selected?.wholeWordKeys?.some(
    (k) => k.trim().toLowerCase() === keyword.trim().toLowerCase(),
  );
  async function save(next: TimeAuditCategory[], done: () => void) {
    onBusy(true);
    setError("");
    setMessage("");
    try {
      await onSave(next);
      done();
      setMessage(
        "Rule changes saved locally through the existing sync flow. Category settings shows database confirmation or pending status.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save rules. Your draft remains here.");
    } finally {
      onBusy(false);
    }
  }
  return (
    <div className="mt-4 space-y-3">
      <details className="rounded-2xl border border-line p-4">
        <summary className="cursor-pointer text-sm font-semibold">
          Bulk rule preview · {drafts.length} staged phrases
        </summary>
        <div className="mt-4 space-y-3">
          <p className="text-xs text-muted">
            Stage several specific phrases, preview their effect on loaded history, then save once.
            These are unsaved drafts until you choose Save batch rules. Existing category order and
            one-event corrections retain priority.
          </p>
          <label className="block text-xs">
            Batch category
            <select
              aria-label="Batch category"
              className={field + " mt-1"}
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Choose category</option>
              {options.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs">
            Phrases, one per line
            <textarea
              aria-label="Batch rule phrases"
              className={field + " mt-1 h-24"}
              maxLength={20000}
              value={phrases}
              onChange={(e) => setPhrases(e.target.value)}
              placeholder={"e.g. GreenSoul Table installation\nCupboard cleaning"}
            />
          </label>
          <button
            className={button}
            disabled={disabled || !categoryId || !phrases.trim()}
            onClick={() => {
              try {
                const next = [
                  ...drafts,
                  ...phrases
                    .split(/\r?\n/)
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((keyword) => ({ keyword, categoryId })),
                ];
                buildAuditRuleBatch(categories, next);
                setDrafts(next);
                setPhrases("");
                setError("");
              } catch (e) {
                setError(e instanceof Error ? e.message : "Invalid phrases.");
              }
            }}
          >
            Add to batch preview
          </button>
          <ul className="max-h-48 space-y-2 overflow-y-auto">
            {drafts.map((d, index) => (
              <li
                key={index}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#fafbf8] p-3 text-xs"
              >
                <span className="break-words">
                  {d.keyword} →{" "}
                  {categories.find((c) => c.id === d.categoryId)?.name || "Removed category"}
                </span>
                <button
                  className={button}
                  disabled={disabled}
                  aria-label={`Remove staged phrase ${index + 1}`}
                  onClick={() => setDrafts(drafts.filter((_, i) => i !== index))}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
          {batch.error && (
            <p role="alert" className="text-xs text-red-700">
              {batch.error}
            </p>
          )}
          {batch.categories && (
            <>
              <p className="text-xs font-semibold">
                {summarizeTimeAuditChanges(categories, batch.categories)}
              </p>
              {renderImpact(batch.categories)}
              <button
                className={button}
                disabled={disabled}
                onClick={() => void save(batch.categories!, () => setDrafts([]))}
              >
                Save batch rules
              </button>
            </>
          )}
          <button
            className={button}
            disabled={disabled || !drafts.length}
            onClick={() => setDrafts([])}
          >
            Discard batch draft
          </button>
        </div>
      </details>
      <details className="rounded-2xl border border-line p-4">
        <summary className="cursor-pointer text-sm font-semibold">
          Rule conflict review · {shared.length} shared keywords
        </summary>
        <div className="mt-4 space-y-3">
          <p className="text-xs text-muted">
            Inspect overlapping keywords without changing priority. Whole-word matching avoids
            matching “insta” inside “installation”. It changes only the chosen keyword; exact
            uppercase INSTAA remains separate.
          </p>
          <ul className="max-h-40 space-y-2 overflow-y-auto">
            {shared.map((row, i) => (
              <li key={i} className="rounded-lg bg-[#fafbf8] p-2 text-xs">
                {row.keyword}: {row.categories.map((c) => c.name).join(" → ")} (first matching
                category wins)
              </li>
            ))}
          </ul>
          <label className="block text-xs">
            Matching category
            <select
              aria-label="Matching category"
              value={selectedCategory}
              className={field + " mt-1"}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setKeyword("");
                setWordDraft(null);
              }}
            >
              <option value="">Choose category</option>
              {options
                .filter((c) => c.matchMode !== "exact-case")
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="block text-xs">
            Keyword to inspect
            <select
              aria-label="Keyword to inspect"
              value={keyword}
              className={field + " mt-1"}
              onChange={(e) => {
                setKeyword(e.target.value);
                setWordDraft(null);
              }}
            >
              <option value="">Choose keyword</option>
              {selected?.keys.map((key, i) => (
                <option key={i} value={key}>
                  {key}
                </option>
              ))}
            </select>
          </label>
          {keyword && (
            <>
              <p className="text-xs text-muted">
                Current matching:{" "}
                {keyword.trim().length <= 3
                  ? "whole word (short-keyword default)"
                  : existingWord
                    ? "whole word"
                    : "substring"}
                . Check the preview before saving; saved-event corrections still override rules.
              </p>
              <button
                className={button}
                disabled={disabled || keyword.trim().length <= 3}
                onClick={() => setWordDraft(!existingWord)}
              >
                {existingWord ? "Preview substring matching" : "Preview whole-word matching"}
              </button>
            </>
          )}
          {conflictDraft && (
            <>
              {renderImpact(conflictDraft)}
              <button
                className={button}
                disabled={disabled}
                onClick={() => void save(conflictDraft, () => setWordDraft(null))}
              >
                Save matching change
              </button>
            </>
          )}
        </div>
      </details>
      {message && (
        <p role="status" className="text-xs">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
