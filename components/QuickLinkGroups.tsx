"use client";
import type { QuickLink } from "@/types/dashboard";
import { quickLinkGroups } from "@/lib/quickLinkGroups";
export function QuickLinkGroups({
  links,
  value,
  onChange,
}: {
  links: QuickLink[];
  value: string;
  onChange: (value: string) => void;
}) {
  const groups = quickLinkGroups(links);
  if (!groups.length && value === "all") return null;
  return (
    <label className="mb-3 block text-xs text-muted">
      Shortcut group
      <select
        aria-label="Quick Link group"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="ml-2 min-h-11 max-w-full rounded-lg border border-line bg-white px-3"
      >
        {value.startsWith("named:") && !groups.some((g) => `named:${g.key}` === value) && (
          <option value={value}>Group no longer exists</option>
        )}
        <option value="all">All shortcuts</option>
        <option value="ungrouped">Ungrouped</option>
        {groups.map((g) => (
          <option key={g.key} value={`named:${g.key}`}>
            {g.name}
          </option>
        ))}
      </select>
    </label>
  );
}
