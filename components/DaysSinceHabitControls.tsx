"use client";
import { useState } from "react";
import type { Habit } from "@/types/dashboard";
import { isSubscriptionDate } from "@/lib/subscriptionValidation";

export function DaysSinceHabitControls({habit,today,onChange}:{habit:Habit;today:string;onChange:(updates:Partial<Habit>)=>void}) {
  const [editing,setEditing]=useState(false);
  const [date,setDate]=useState("");
  const anchor=habit.counterStartDate;
  const save=(value:string)=>{
    if(!isSubscriptionDate(value)||value>today)return;
    onChange({trackingMode:"days-since",counterStartDate:value});
    setEditing(false);
  };
  return <div className="mt-3 space-y-2">
    <p className="text-[10px] text-muted">Last {habit.name.toLowerCase()}: {anchor&&isSubscriptionDate(anchor)?new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric"}).format(new Date(`${anchor}T12:00:00`)):"Not recorded"}</p>
    {editing?<form className="flex flex-wrap items-center gap-2" onSubmit={event=>{event.preventDefault();save(date);}}>
      <label className="text-xs">Last {habit.name.toLowerCase()} date<input aria-label={`Last ${habit.name.toLowerCase()} date`} type="date" required max={today} value={date} onChange={event=>setDate(event.target.value)} className="block min-h-11 rounded-lg border border-line px-2"/></label>
      <button className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs" disabled={!isSubscriptionDate(date)||date>today}>Save date</button>
      <button type="button" className="min-h-11 px-2 text-xs text-muted" onClick={()=>setEditing(false)}>Cancel</button>
    </form>:<div className="flex flex-wrap gap-2">
      <button type="button" disabled={anchor===today} onClick={()=>save(today)} className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs font-semibold text-forest disabled:opacity-50">{anchor===today?"Recorded today":habit.name.toLowerCase()==="haircut"?"Got a haircut today":"Record today"}</button>
      <button type="button" onClick={()=>{setDate(anchor||today);setEditing(true);}} className="btn-theme min-h-11 rounded-lg border border-line px-3 text-xs">Correct date</button>
    </div>}
  </div>;
}
