"use client";
import { useRef, useState } from "react";
import type { Subscription } from "@/types/subscriptions";
import type { AirtelData } from "@/types/airtel";
import { monthOffset, paymentCalendarEvents } from "@/lib/paymentCalendar";
export function PaymentCalendar({
  subscriptions,
  airtel,
}: {
  subscriptions: Subscription[];
  airtel: AirtelData;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const today = new Intl.DateTimeFormat("en-CA").format(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState("");
  const events = paymentCalendarEvents(subscriptions, airtel, month);
  const first = new Date(`${month}-01T12:00:00Z`);
  const offset = (first.getUTCDay() + 6) % 7;
  const last = new Date(first);
  last.setUTCMonth(last.getUTCMonth() + 1);
  last.setUTCDate(0);
  const updateMonth = (value: string) => {
    if (/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) {
      setMonth(value);
      setDay("");
    }
  };
  const visible = day ? events.filter((item) => item.date === day) : events;
  return (
    <>
      <button
        type="button"
        className="btn-theme rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold"
        onClick={() => dialog.current?.showModal()}
      >
        Payments calendar
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="payments-calendar-title"
        className="m-auto max-h-[85vh] w-[calc(100%-2rem)] max-w-xl overflow-auto rounded-2xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-black/40"
      >
        <div className="flex justify-between gap-3">
          <h3 id="payments-calendar-title" className="font-bold">
            Upcoming payments & access
          </h3>
          <button
            autoFocus
            type="button"
            className="btn-theme-quiet rounded px-2 py-1 text-sm"
            onClick={() => dialog.current?.close()}
          >
            Close
          </button>
        </div>
        <p className="mt-3 text-xs text-muted">
          Scheduled dates and projections only, not new payments. Bundled access shares its Airtel
          expiry. Recharge expiry does not assume another plan or price.
        </p>
        <div className="my-4 flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Previous payment month"
            className="btn-theme rounded border border-line px-3 py-1"
            onClick={() => updateMonth(monthOffset(month, -1))}
          >
            ←
          </button>
          <label className="text-xs">
            Month
            <input
              type="month"
              className="ml-2 rounded border border-line p-2"
              value={month}
              onChange={(event) => updateMonth(event.target.value)}
            />
          </label>
          <button
            type="button"
            aria-label="Next payment month"
            className="btn-theme rounded border border-line px-3 py-1"
            onClick={() => updateMonth(monthOffset(month, 1))}
          >
            →
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((name) => (
            <span key={name} className="py-1 font-semibold">
              {name}
            </span>
          ))}
          {Array.from({ length: offset + last.getUTCDate() }, (_, index) => {
            const number = index - offset + 1;
            if (number < 1) return <span key={index} />;
            const date = `${month}-${String(number).padStart(2, "0")}`;
            const count = events.filter((item) => item.date === date).length;
            return (
              <button
                key={index}
                type="button"
                aria-label={`${date}: ${count} scheduled items`}
                aria-pressed={day === date}
                className={`btn-theme-quiet min-h-12 rounded-lg border p-1 ${day === date ? "border-forest bg-red-50" : "border-line"} ${date === today ? "font-bold text-forest" : ""}`}
                onClick={() => setDay((previous) => (previous === date ? "" : date))}
              >
                {number}
                {!!count && (
                  <span className="mt-1 block rounded bg-red-50 text-[10px] text-forest">
                    {count} item{count === 1 ? "" : "s"}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex justify-between gap-2 text-xs">
          <h4 className="font-semibold">{day || "All dates in this month"}</h4>
          {day && (
            <button
              type="button"
              className="btn-theme-quiet rounded px-2"
              onClick={() => setDay("")}
            >
              Show month
            </button>
          )}
        </div>
        {!visible.length && (
          <p className="mt-3 text-xs text-muted">No recorded upcoming dates for this selection.</p>
        )}
        <ul className="mt-2 divide-y divide-line">
          {visible.map((item) => (
            <li key={item.id} className="py-3 text-xs">
              <strong>
                {item.date} · {item.name}
              </strong>
              <p className="mt-1 text-muted">
                {item.kind === "expiry"
                  ? "Access expiry · no additional payment assumed"
                  : `${item.projected ? "Projected renewal" : item.date < today ? "Overdue recorded renewal" : "Recorded renewal"} · ${new Intl.NumberFormat("en-IN", { style: "currency", currency: item.currency }).format(item.amount!)} · not marked paid`}
              </p>
            </li>
          ))}
        </ul>
      </dialog>
    </>
  );
}
