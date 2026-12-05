'use client';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { LogOut, Pencil, CalendarPlus, X } from 'lucide-react';
import { useWorkspacePreferences } from './WorkspacePreferences';
import { awayDuration, awaySnapshot, formatAwayDuration, localAwayTime, safeAwayCalendarUrl, validAwaySession, type AwaySession } from '@/lib/timeAway';
import type { DashboardEvent } from '@/types/dashboard';

const Context = createContext<{ active?: AwaySession; ready: boolean; tap: () => void; open: () => void }>({ready:false,tap:()=>{},open:()=>{}});
const button = 'rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold transition hover:bg-red-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-700 disabled:opacity-50';
const date = (value: string) => new Date(value).toLocaleString(undefined, {month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'});
export function TimeAwayProvider({ children, account, ready, flush, onCalendarEvent }: {children:React.ReactNode;account:string|null;ready:boolean;flush:()=>Promise<boolean>;onCalendarEvent:(event:DashboardEvent)=>void}) {
  const {records,save} = useWorkspacePreferences();
  const latest = useRef(records); latest.current = records;
  const sessions = records.filter(validAwaySession);
  const active = sessions.find(r=>!r.returnedAt);
  const [open,setOpen]=useState(false), [editing,setEditing]=useState<AwaySession|null>(null), [confirm,setConfirm]=useState<AwaySession|null>(null), [busy,setBusy]=useState(false), [error,setError]=useState('');
  const lastTap=useRef(0);
  const modal=useRef<HTMLDialogElement>(null);
  useEffect(()=>{if(open && !modal.current?.open)modal.current?.showModal();},[open]);
  const lock=useRef(false), identity=useRef(account); identity.current=account;
  const mounted=useRef(true); useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const update=(record:AwaySession)=>{
    const next=[...latest.current.filter(r=>r.id!==record.id),record];
    latest.current=next; save(next);
  };
  const tap=()=>{
    if(!ready || !account || lock.current || Date.now()-lastTap.current<600)return;
    lastTap.current=Date.now();
    const now=new Date().toISOString(), current=latest.current.filter(validAwaySession).find(r=>!r.returnedAt);
    if(current && Date.parse(now)<Date.parse(current.departureAt)){setError("Your device clock is before departure. Correct the departure time first.");setOpen(true);return;}
    update(current ? {...current,returnedAt:now} : {id:'away:'+crypto.randomUUID(),kind:'away-session',departureAt:now,label:''});
    if(current){setOpen(true);setEditing({...current,returnedAt:now});}
  };
  const exportRecord=async()=>{
    if(!confirm || lock.current || !account)return;
    lock.current=true;setBusy(true);setError(''); const owner=account, record=confirm;
    try{
      if(!navigator.onLine || !await flush())throw new Error('Wait for account sync before exporting. Your outing is kept locally.');
      if(identity.current!==owner || !mounted.current)return;
      const response=await fetch('/api/calendar/away',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:record.id,snapshot:awaySnapshot(record),expectedAccount:owner,confirm:true})});
      const result=await response.json();if(!response.ok)throw new Error(result.error||'Export failed.');
      if(identity.current!==owner || !mounted.current)return;
      const current=latest.current.find(r=>r.id===record.id);
      if(validAwaySession(current))update({...current,calendar:{eventId:result.event.id,snapshot:result.snapshot,url:safeAwayCalendarUrl(result.event.htmlLink)?result.event.htmlLink:'https://calendar.google.com/'}});
      onCalendarEvent({...result.event,source:'google',calendarId:'primary',isCustom:false});setConfirm(null);
    }catch(e){if(mounted.current && identity.current===owner)setError(e instanceof Error?e.message:'Export failed.');}
    finally{lock.current=false;if(mounted.current){setBusy(false);}}
  };
  return <Context.Provider value={{active,ready:ready&&!!account,tap,open:()=>setOpen(true)}}>{children}{open&&<dialog ref={modal} aria-label="Time away" className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-lg rounded-2xl bg-transparent p-0 backdrop:bg-black/30" onCancel={e=>{e.preventDefault();if(!busy){setOpen(false);setEditing(null);setConfirm(null);}}}>
    <section className="max-h-[85dvh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-white p-4 shadow-xl" onKeyDown={e=>{if(e.key==='Escape'&&!busy){setOpen(false);setEditing(null);setConfirm(null);}}}>
      <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Time away</h2><button autoFocus disabled={busy} aria-label="Close time away" className={button} onClick={()=>{setOpen(false);setEditing(null);setConfirm(null);}}><X size={16}/></button></div>
      <p className="my-2 text-xs text-muted">Manual taps only. No location tracking. Calendar export requires your confirmation.</p>
      {error&&<p role="alert" className="my-2 text-sm text-red-700">{error}</p>}
      {editing ? <AwayEditor record={editing} onCancel={()=>setEditing(null)} onSave={record=>{const current=latest.current.find(r=>r.id===record.id);if(!validAwaySession(current)||awaySnapshot(current)!==awaySnapshot(editing)){setError('This outing changed. Close and reopen it before editing.');return;}update(record);setEditing(null);setError('');}}/> : confirm ? <div className="space-y-3 rounded-xl border border-line p-3"><h3 className="font-semibold">Add to Google Calendar?</h3><p className="text-sm">{confirm.label||'Time away'}<br/>{date(confirm.departureAt)} → {date(confirm.returnedAt!)}</p><p className="text-xs text-muted">Creates one event in your primary calendar. Later edits here do not alter the calendar copy.</p><div className="flex gap-2"><button disabled={busy} className={button} onClick={()=>setConfirm(null)}>Cancel</button><button disabled={busy} className={button} onClick={()=>void exportRecord()}>{busy?'Adding…':'Confirm calendar export'}</button></div></div> : <>
      <TimeAwayControl/>
      <ul className="mt-3 space-y-2">{[...sessions].sort((a,b)=>Date.parse(b.departureAt)-Date.parse(a.departureAt)).map(record=><li key={record.id} className="rounded-xl border border-line p-3"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words text-sm font-semibold">{record.label||'Outing'}</h3><p className="text-xs text-muted">{date(record.departureAt)} → {record.returnedAt?date(record.returnedAt):'Still out'}</p><p className="mt-1 text-sm">{record.returnedAt?formatAwayDuration(awayDuration(record)):'In progress'}</p></div><button disabled={busy} aria-label={`Edit ${record.label||'outing'}`} className={button} onClick={()=>{setError('');setEditing(record);}}><Pencil size={14}/></button></div>{record.calendar?<p className="mt-2 text-xs"><a className="text-red-700 underline" href={record.calendar.url} target="_blank" rel="noopener noreferrer">View calendar copy ↗</a>{record.calendar.snapshot!==awaySnapshot(record)&&' · Times or label changed here; correct the calendar copy separately.'}</p>:record.returnedAt&&<button className={button+' mt-2 inline-flex items-center gap-1'} onClick={()=>{setError('');setConfirm(record);}}><CalendarPlus size={13}/>Add to calendar</button>}</li>)}</ul>{!sessions.length&&<p className="my-4 text-sm text-muted">Tap Leaving when you head out. Your history will appear here.</p>}</>}
    </section></dialog>}</Context.Provider>;
}
function AwayEditor({record,onSave,onCancel}:{record:AwaySession;onSave:(r:AwaySession)=>void;onCancel:()=>void}){
  const [label,setLabel]=useState(record.label),[start,setStart]=useState(localAwayTime(record.departureAt)),[end,setEnd]=useState(record.returnedAt?localAwayTime(record.returnedAt):''),[error,setError]=useState('');
  return <form className="space-y-3" onSubmit={e=>{e.preventDefault();const departure=new Date(start),returned=end?new Date(end):null;if(!Number.isFinite(+departure)||+departure>Date.now()||returned&&(!Number.isFinite(+returned)||+returned<+departure||+returned>Date.now())){setError('Use past times, with return at or after departure.');return;}const next={...record,label:label.trim(),departureAt:start===localAwayTime(record.departureAt)?record.departureAt:departure.toISOString(),...(returned?{returnedAt:end===localAwayTime(record.returnedAt!)?record.returnedAt:returned.toISOString()}:{})};if(validAwaySession(next))onSave(next);}}>
  <label className="block text-sm">Label (optional)<input className="mt-1 w-full rounded-xl border border-line p-2" maxLength={120} value={label} onChange={e=>setLabel(e.target.value)} placeholder="Gym or Errands"/></label>
  <label className="block text-sm">Departure<input type="datetime-local" step="1" required className="mt-1 w-full min-w-0 rounded-xl border border-line p-2" value={start} onChange={e=>setStart(e.target.value)}/></label>
  {record.returnedAt&&<label className="block text-sm">Return<input type="datetime-local" step="1" required className="mt-1 w-full min-w-0 rounded-xl border border-line p-2" value={end} onChange={e=>setEnd(e.target.value)}/></label>}
  {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}<div className="flex gap-2"><button type="button" className={button} onClick={onCancel}>Cancel</button><button className={button}>Save outing</button></div></form>;
}
export function TimeAwayControl({compact=false}:{compact?:boolean}){
  const {active,ready,tap,open}=useContext(Context);const [now,setNow]=useState(()=>Date.now());useEffect(()=>{if(!active)return;const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[active]);
  return <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-2"><button type="button" disabled={!ready} onClick={tap} title={ready?'Record the current time':'Wait for your account to load'} className={(compact?'rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold transition hover:bg-red-50 disabled:opacity-50':button)+' inline-flex items-center gap-1.5'}><LogOut size={14}/>{active?'I’m back':'Leaving'}</button><button type="button" onClick={open} title={active?`Left ${date(active.departureAt)} · Review or edit outing`:"Review outings"} className="inline-flex min-h-9 items-center rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700">{active?'Time away · '+formatAwayDuration(awayDuration(active,now)):'Time away'}</button></div>;
}
export function TimeAwayHistory(){const {open}=useContext(Context);return <section className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4"><div><h2 className="text-sm font-semibold">Time away</h2><p className="text-xs text-muted">Manual outings · Separate from calendar totals</p></div><button className={button} onClick={open}>Review outings</button></section>;}
