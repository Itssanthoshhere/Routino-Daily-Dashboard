"use client";
import { useState } from "react";
import { downloadText } from "@/lib/downloadText";
export function ReviewExportButton({
  kind,
  filename,
  content,
}: {
  kind: "weekly" | "monthly";
  filename: string;
  content: () => string;
}) {
  const [message, setMessage] = useState("");
  return (
    <div className="my-3 text-xs">
      <button
        type="button"
        className="btn-theme min-h-11 rounded-lg border border-line bg-white px-3 text-[11px] font-semibold"
        onClick={() => {
          try {
            downloadText(content(), filename, "text/markdown;charset=utf-8");
            setMessage("Report download requested. Loaded records are unchanged.");
          } catch {
            setMessage("Could not create the report download.");
          }
        }}
      >
        Export {kind} review Markdown
      </button>
      <p className="mt-1 text-[10px] text-muted">
        Includes the displayed counts and source labels. Review the downloaded report before
        sharing.
      </p>
      {message && (
        <p role="status" className="mt-1 text-[10px]">
          {message}
        </p>
      )}
    </div>
  );
}
