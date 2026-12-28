"use client";
import { useEffect, useRef, useState } from "react";
import { Users, Phone, Pencil } from "lucide-react";
import type { AirtelData, AirtelFamilyMember, AirtelFamilyObservation } from "@/types/airtel";
import { emptyAirtelData } from "@/types/airtel";
import {
  saveFamilyMember,
  familyRecordedTotals,
  maskedFamilyPhone,
  addFamilyObservation,
} from "@/lib/airtelFamily";
import { isAirtelData } from "@/lib/airtelValidation";
import { AirtelRechargeTracker } from "@/components/AirtelRechargeTracker";
const action = "btn-theme rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold";
const input = "mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm";
const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(amount);
const today = () => new Intl.DateTimeFormat("en-CA").format(new Date());
export function AirtelFamily({
  saved,
  onChange,
  disabled,
}: {
  saved: AirtelData;
  onChange?: (data: AirtelData) => void;
  disabled: boolean;
}) {
  const members = saved.familyMembers || [];
  const [selected, setSelected] = useState<string | null>(null),
    [profile, setProfile] = useState<AirtelFamilyMember | null>(null),
    [observation, setObservation] = useState<AirtelFamilyObservation | null>(null),
    [error, setError] = useState(""),
    [reveal, setReveal] = useState(false),
    [showArchived, setShowArchived] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = members.find((m) => m.id === selected);
  const visible = members.filter((m) => showArchived || !m.archived);
  useEffect(() => {
    if (!selected) {
      dialog.current?.close();
      return;
    }
    dialog.current?.showModal();
    setReveal(false);
    setObservation(null);
  }, [selected]);
  const persist = (member: AirtelFamilyMember) => {
    if (disabled || !onChange) return false;
    const next = saveFamilyMember(saved, member);
    if (!isAirtelData(next)) {
      setError("Check the mobile number, dates, amounts and duplicate profiles before saving.");
      return false;
    }
    onChange(next);
    setError("");
    return true;
  };
  return (
    <section className="rounded-2xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="flex items-center gap-2 text-lg font-semibold">
            <Users size={20} />
            Family recharges
          </h4>
          <p className="mt-1 text-xs text-muted">
            All family numbers, plan details, validity and recharge history in one place.
          </p>
        </div>
        <button
          type="button"
          disabled={disabled || members.length >= 20}
          className={action}
          onClick={() => {
            setError("");
            setProfile({
              id: crypto.randomUUID(),
              name: "",
              relationship: "other",
              phone: "",
              observations: [],
              recharge: emptyAirtelData(),
            });
          }}
        >
          Add family member
        </button>
      </div>
      <div className="my-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <p>
          <strong>{money(familyRecordedTotals(members))}</strong> confirmed family payments recorded
          · screenshot plan prices are not payments
        </p>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          Include archived profiles
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {visible.map((member) => {
          const latest = [...member.observations]
            .reverse()
            .sort((a, b) => b.recordedOn.localeCompare(a.recordedOn))
            .at(0);
          const plan = member.recharge.plan;
          const expiry = plan?.endDate || latest?.expiresOn;
          const days = expiry
            ? Math.max(0, Math.round((Date.parse(expiry) - Date.parse(today())) / 86400000) + 1)
            : null;
          return (
            <article key={member.id} className="rounded-2xl border border-line bg-[#fafbf8] p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h5 className="font-semibold">
                    {member.name}
                    {member.archived ? " · Archived" : ""}
                  </h5>
                  <p className="mt-1 flex items-center gap-2 text-xs text-muted">
                    <Phone size={12} />
                    {member.phone} · {member.relationship}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Edit family profile ${member.name}`}
                  className={action}
                  disabled={disabled}
                  onClick={() => {
                    setProfile(structuredClone(member));
                    setError("");
                  }}
                >
                  <Pencil size={14} />
                </button>
              </div>
              {plan ? (
                <>
                  <p className="mt-3 text-xl font-bold text-forest">{money(plan.amount)}</p>
                  <p className="mt-1 text-xs">
                    {plan.startDate} – {plan.endDate} · {days} days including today
                  </p>
                </>
              ) : latest ? (
                <>
                  <p className="mt-3 text-xl font-bold text-forest">
                    {money(latest.planAmount)}{" "}
                    <span className="text-xs font-normal text-muted">plan price shown</span>
                  </p>
                  <p className="mt-1 text-xs">{latest.planLabel}</p>
                  <p className="mt-1 text-xs text-muted">
                    {latest.remainingDataGB === undefined
                      ? ""
                      : `${latest.remainingDataGB} GB remaining at last check`}
                    {latest.reportedDaysLeft === undefined
                      ? ""
                      : ` · ${latest.reportedDaysLeft} days shown`}
                  </p>
                  <p className="mt-2 text-xs font-medium text-amber-800">
                    {latest.expiresOn
                      ? `Valid until ${latest.expiresOn} · verified on ${latest.recordedOn}`
                      : "Exact start and expiry dates not yet confirmed."}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-xs text-muted">
                  No current plan or screenshot details recorded.
                </p>
              )}
              <button
                type="button"
                className={action + " mt-4"}
                onClick={() => {
                  setSelected(member.id);
                  setProfile(null);
                  setError("");
                }}
              >
                Manage details & history
              </button>
              <div className="mt-4 space-y-3 border-t border-line pt-4 text-xs">
                {latest && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-muted">Validity remaining</p>
                        <p className="mt-1 font-semibold">
                          {days !== null
                            ? `${days} days including today`
                            : latest.reportedDaysLeft !== undefined
                              ? `${latest.reportedDaysLeft} days at last check`
                              : "Not confirmed"}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted">Last checked</p>
                        <p className="mt-1 font-semibold">
                          {latest.recordedOn} ·{" "}
                          {latest.source === "airtel-website"
                            ? "Airtel website"
                            : latest.source === "screenshot"
                              ? "Screenshot"
                              : "Manual update"}
                        </p>
                      </div>
                    </div>
                    {latest.dailyDataGB !== undefined && <p>{latest.dailyDataGB} GB daily data</p>}
                    <p className="whitespace-pre-wrap leading-relaxed text-muted">{latest.notes}</p>
                  </>
                )}
                <p>
                  <span className="text-muted">Recorded payments: </span>
                  <strong>{money(familyRecordedTotals([member]))}</strong>
                </p>
                <p className="text-muted">
                  Balances reflect the last check. Open history to add payments or update plan
                  details.
                </p>
              </div>
            </article>
          );
        })}
      </div>
      {!visible.length && (
        <p className="rounded-xl border border-dashed border-line p-4 text-sm text-muted">
          No family profiles saved yet.
        </p>
      )}
      {profile && (
        <form
          className="mt-4 rounded-xl border border-line p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (
              persist({
                ...(members.find((m) => m.id === profile.id) || profile),
                name: profile.name.trim(),
                phone: profile.phone.trim(),
                relationship: profile.relationship,
                archived: profile.archived,
              })
            )
              setProfile(null);
          }}
        >
          <h5 className="font-semibold">Family profile</h5>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-xs">
              Name
              <input
                required
                maxLength={120}
                className={input}
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              />
            </label>
            <label className="text-xs">
              Relationship
              <select
                className={input}
                value={profile.relationship}
                onChange={(e) =>
                  setProfile({
                    ...profile,
                    relationship: e.target.value as AirtelFamilyMember["relationship"],
                  })
                }
              >
                {["mother", "sister", "father", "brother", "other"].map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              Mobile number
              <input
                required
                inputMode="tel"
                pattern="[6-9][0-9]{9}"
                maxLength={10}
                className={input}
                value={profile.phone}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
              />
            </label>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={!!profile.archived}
                onChange={(e) => setProfile({ ...profile, archived: e.target.checked })}
              />
              Archive profile (history retained)
            </label>
          </div>
          <div className="mt-3 flex gap-2">
            <button disabled={disabled} className={action}>
              Save profile
            </button>
            <button type="button" className={action} onClick={() => setProfile(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="mt-3 text-xs text-red-700">
          {error}
        </p>
      )}
      <dialog
        ref={dialog}
        onClose={() => {
          setSelected(null);
          setObservation(null);
          setReveal(false);
        }}
        aria-labelledby="family-member-title"
        className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-4xl overflow-auto rounded-2xl border border-line bg-[#fafbf8] p-5 text-ink backdrop:bg-black/40"
      >
        {current && (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="family-member-title" className="text-xl font-semibold">
                  {current.name} · Airtel
                </h3>
                <p className="mt-1 text-sm text-muted">
                  {reveal ? current.phone : maskedFamilyPhone(current.phone)} ·{" "}
                  {current.relationship}
                </p>
                <button
                  type="button"
                  className={action + " mt-2"}
                  onClick={() => setReveal(!reveal)}
                >
                  {reveal ? "Hide number" : "Show number"}
                </button>
              </div>
              <button type="button" className={action} onClick={() => dialog.current?.close()}>
                Close
              </button>
            </div>
            <section className="my-5 rounded-2xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-semibold">Plan updates · {current.observations.length}</h4>
                <button
                  type="button"
                  disabled={disabled || current.observations.length >= 100}
                  className={action}
                  onClick={() => {
                    setObservation({
                      id: crypto.randomUUID(),
                      recordedOn: today(),
                      source: "manual",
                      planAmount: 0,
                      planLabel: "",
                      notes: "",
                    });
                    setError("");
                  }}
                >
                  Add plan update
                </button>
              </div>
              <p className="mt-2 text-xs text-muted">
                Screenshot balances and days left describe that snapshot, not live usage. Prices
                here are not added to payment totals. Unknown capture dates and validity are not
                guessed.
              </p>
              <ul className="mt-3 divide-y divide-line">
                {[...current.observations]
                  .reverse()
                  .sort((a, b) => b.recordedOn.localeCompare(a.recordedOn))
                  .map((o) => (
                    <li key={o.id} className="py-3 text-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <strong>
                            {money(o.planAmount)} · {o.planLabel}
                          </strong>
                          <p className="mt-1 text-muted">
                            Recorded {o.recordedOn} · {o.source} ·{" "}
                            {o.capturedOn
                              ? `Captured ${o.capturedOn}`
                              : "Capture date not confirmed"}
                          </p>
                          <p className="mt-1">
                            {o.remainingDataGB !== undefined
                              ? `${o.remainingDataGB} GB remaining · `
                              : ""}
                            {o.reportedDaysLeft !== undefined
                              ? `${o.reportedDaysLeft} days shown`
                              : ""}
                            {o.dailyDataGB !== undefined ? ` · ${o.dailyDataGB} GB/day` : ""}
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-muted">
                            {o.expiresOn ? `Valid until ${o.expiresOn}. ` : ""}
                            {o.notes}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={disabled}
                          className={action}
                          onClick={() => setObservation({ ...o })}
                        >
                          Edit update
                        </button>
                      </div>
                    </li>
                  ))}
              </ul>
              {observation && (
                <form
                  className="mt-4 space-y-3 rounded-xl bg-stone-50 p-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (persist(addFamilyObservation(current, observation))) setObservation(null);
                  }}
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs">
                      Plan price shown
                      <input
                        required
                        type="number"
                        min="0"
                        step="0.01"
                        className={input}
                        value={
                          Number.isFinite(observation.planAmount) ? observation.planAmount : ""
                        }
                        onChange={(e) =>
                          setObservation({ ...observation, planAmount: e.target.valueAsNumber })
                        }
                      />
                    </label>
                    <label className="text-xs">
                      Plan label
                      <input
                        maxLength={180}
                        className={input}
                        value={observation.planLabel}
                        onChange={(e) =>
                          setObservation({ ...observation, planLabel: e.target.value })
                        }
                      />
                    </label>
                    <label className="text-xs">
                      Recorded on
                      <input
                        required
                        type="date"
                        className={input}
                        value={observation.recordedOn}
                        onChange={(e) =>
                          setObservation({ ...observation, recordedOn: e.target.value })
                        }
                      />
                    </label>
                    <label className="text-xs">
                      Captured on (if known)
                      <input
                        type="date"
                        className={input}
                        value={observation.capturedOn || ""}
                        onChange={(e) =>
                          setObservation({
                            ...observation,
                            capturedOn: e.target.value || undefined,
                          })
                        }
                      />
                    </label>
                    <label className="text-xs">
                      Verified expiry date
                      <input
                        type="date"
                        className={input}
                        value={observation.expiresOn || ""}
                        onChange={(e) =>
                          setObservation({ ...observation, expiresOn: e.target.value || undefined })
                        }
                      />
                    </label>
                    <label className="text-xs">
                      Source
                      <select
                        className={input}
                        value={observation.source}
                        onChange={(e) =>
                          setObservation({
                            ...observation,
                            source: e.target.value as AirtelFamilyObservation["source"],
                          })
                        }
                      >
                        {["manual", "screenshot", "airtel-website"].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                    {(["remainingDataGB", "reportedDaysLeft", "dailyDataGB"] as const).map(
                      (field) => (
                        <label key={field} className="text-xs">
                          {field === "remainingDataGB"
                            ? "Remaining data (GB)"
                            : field === "dailyDataGB"
                              ? "Daily data (GB)"
                              : "Days left shown"}
                          <input
                            type="number"
                            min="0"
                            step={field === "reportedDaysLeft" ? 1 : 0.1}
                            className={input}
                            value={observation[field] ?? ""}
                            onChange={(e) =>
                              setObservation({
                                ...observation,
                                [field]: e.target.value === "" ? undefined : e.target.valueAsNumber,
                              })
                            }
                          />
                        </label>
                      ),
                    )}
                  </div>
                  <label className="block text-xs">
                    Notes
                    <textarea
                      maxLength={2000}
                      className={input}
                      value={observation.notes}
                      onChange={(e) => setObservation({ ...observation, notes: e.target.value })}
                    />
                  </label>
                  <div className="flex gap-2">
                    <button className={action} disabled={disabled}>
                      Save update
                    </button>
                    <button type="button" className={action} onClick={() => setObservation(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </section>
            <AirtelRechargeTracker
              observedPlan={
                [...current.observations]
                  .reverse()
                  .sort((a, b) => b.recordedOn.localeCompare(a.recordedOn))[0]
              }
              key={current.id}
              ownerLabel={current.name}
              includeFamily={false}
              saved={current.recharge}
              onChange={(next) => persist({ ...current, recharge: next })}
              disabled={disabled}
              journals={{}}
              isLive={false}
            />
            {error && (
              <p role="alert" className="mt-3 text-xs text-red-700">
                {error}
              </p>
            )}
          </>
        )}
      </dialog>
    </section>
  );
}
