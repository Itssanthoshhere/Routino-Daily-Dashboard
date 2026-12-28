import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
export function TaskPanelHeading({
  icon,
  title,
  subtitle,
  metric,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  metric: string;
}) {
  return (
    <summary className="flex min-h-20 cursor-pointer list-none items-center gap-3 rounded-2xl p-4 transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/50 sm:px-5 [&::-webkit-details-marker]:hidden">
      <span
        aria-hidden="true"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-forest/5 text-forest"
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-ink">{title}</span>
        <span className="mt-1 block text-[11px] font-normal text-muted">{subtitle}</span>
        <span className="mt-2 inline-block rounded-full bg-stone-100 px-2.5 py-1 text-[10px] font-semibold text-muted sm:hidden">
          {metric}
        </span>
      </span>
      <span className="hidden shrink-0 rounded-full bg-stone-100 px-2.5 py-1.5 text-[10px] font-semibold text-muted sm:block">
        {metric}
      </span>
      <ChevronDown
        size={16}
        aria-hidden="true"
        className="shrink-0 text-muted transition-transform group-open/taskpanel:rotate-180"
      />
    </summary>
  );
}
