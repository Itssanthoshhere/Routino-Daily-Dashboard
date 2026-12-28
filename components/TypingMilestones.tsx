"use client";
import { Award, Trophy } from "lucide-react";
import type { Habit } from "@/types/dashboard";
import type { TypingSource } from "@/lib/typingPractice";
import { typingMilestones } from "@/lib/typingMilestones";
export function TypingMilestones({
  habit,
  today,
  source,
  sourceName,
}: {
  habit: Habit;
  today: string;
  source: TypingSource;
  sourceName: string;
}) {
  const data = typingMilestones(habit, today, source);
  return (
    <section
      aria-label="Typing milestones"
      className="space-y-3 border-t border-[#40444c] p-4 sm:p-6"
    >
      <details>
        <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-2">
          <Trophy size={16} className="text-[#f1c85a]" aria-hidden="true" />
          <span className="text-sm font-semibold">Recorded milestones</span>
          <span className="ml-auto text-[10px] text-[#b7b9bf]">
            {data.days} days · {sourceName}
          </span>
        </summary>
        <div className="mt-3 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-[#50555e] bg-[#2d3138] p-3">
              <p className="text-[10px] text-[#b7b9bf]">Practice days · all sources</p>
              <p className="mt-2 font-mono text-xl text-[#f1c85a]">{data.days} unique days</p>
              <p className="mt-1 text-[11px] text-[#c4c6cc]">
                {data.next
                  ? `${data.remaining} more days to ${data.next}`
                  : "All listed practice-day milestones reached."}
              </p>
            </div>
            <div className="rounded-xl border border-[#50555e] bg-[#2d3138] p-3">
              <p className="text-[10px] text-[#b7b9bf]">Personal best · {sourceName}</p>
              <p className="mt-2 font-mono text-xl text-[#f1c85a]">
                {data.best ? `${data.best.wpm.toFixed(1)} WPM` : "—"}
              </p>
              <p className="mt-1 text-[11px] text-[#c4c6cc]">
                {data.best
                  ? `Recorded ${data.best.date}`
                  : "No dated WPM record from this source yet."}
              </p>
            </div>
          </div>
          {data.earned.length > 0 && (
            <ul className="flex flex-wrap gap-2" aria-label="Earned practice milestones">
              {data.earned.slice(-3).map((row) => (
                <li
                  key={row.target}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#6d6340] bg-[#373328] px-3 py-2 text-[11px] text-[#f1c85a]"
                >
                  <Award size={13} aria-hidden="true" />
                  {row.target} days · {row.date}
                </li>
              ))}
            </ul>
          )}
          <p className="text-[10px] leading-relaxed text-[#b7b9bf]">
            Derived from saved, dated check-ins and imported sessions through today. Website
            snapshots and future dates are excluded. A personal best covers imported records only;
            websites and test settings can differ. Opening this panel does not add completions.
          </p>
        </div>
      </details>
    </section>
  );
}
