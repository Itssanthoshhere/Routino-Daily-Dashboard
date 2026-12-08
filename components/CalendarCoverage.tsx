'use client';
import type {CalendarCoverageInfo} from '@/lib/calendarCoverage';
export type {CalendarCoverageInfo} from '@/lib/calendarCoverage';
export function CalendarCoverage({sources=[]}:{sources?:CalendarCoverageInfo[]}){
 const date=(s:string)=>Number.isFinite(Date.parse(s))?new Date(s).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}):'Unknown';
 return <details className="mb-4 rounded-xl border border-line bg-white p-3 text-xs"><summary className="min-h-11 cursor-pointer font-semibold">Calendar coverage · {sources.length?sources.every(s=>s.complete)?'loaded ranges':'partial sources':'not reported'}</summary><p className="my-2 text-muted">Empty dates outside these ranges are not verified availability. Loaded events can become stale; booking rechecks connected calendars.</p>{sources.length?<ul className="space-y-2">{sources.map((s,i)=><li key={`${s.source}:${i}`} className="break-words"><strong>{s.source}</strong>: {date(s.start)} – {date(s.end)} · {s.complete?'Range fetched':'Incomplete or failed'}<small className="block text-muted">Checked {Number.isFinite(Date.parse(s.checkedAt))?new Date(s.checkedAt).toLocaleString():'Unknown'}</small></li>)}</ul>:<p>No provider range metadata is loaded. Saved custom events do not establish calendar coverage.</p>}</details>;
}
