import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
export function SubscriptionPanelHeading({
  icon,
  title,
  subtitle,
  count,
  disclosure = false,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  count?: number;
  disclosure?: boolean;
}) {
  const content = (
    <>
      <span
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/5 text-forest"
        aria-hidden="true"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        {disclosure ? (
          <span className="block text-sm font-semibold text-ink">{title}</span>
        ) : (
          <span role="heading" aria-level={4} className="block text-sm font-semibold text-ink">
            {title}
          </span>
        )}
        <span className="mt-0.5 block text-[11px] font-normal text-muted">{subtitle}</span>
      </span>
      {count !== undefined && (
        <span className="shrink-0 rounded-full bg-stone-100 px-2.5 py-1.5 text-[10px] font-semibold text-muted">
          {count}
          <span className="sr-only"> items</span>
        </span>
      )}
      {disclosure && (
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-muted transition-transform group-open:rotate-180"
        />
      )}
    </>
  );
  return disclosure ? (
    <summary className="flex min-h-16 cursor-pointer list-none items-center gap-3 rounded-2xl p-4 transition-colors hover:bg-stone-50 sm:px-5">
      {content}
    </summary>
  ) : (
    <div className="flex items-center gap-3">{content}</div>
  );
}
