'use client';
import {useContext,useEffect,useState} from 'react';
import {Bookmark,ArrowUpRight,Plus} from 'lucide-react';
import type {QuickLink} from '@/types/dashboard';
import {AccountStorageContext,useAccountStorage} from '@/components/AccountStorage';
import {isReadingLink,readingStatus} from '@/lib/noteOrganization';
import {compareSavedLinks} from '@/lib/savedLinks';
/** Overview is a compact entry point; all management stays in the dedicated section. */
export function SavedLinksOverview({links,onOpen,onBrowse,onAdd}:{links:QuickLink[];onOpen:(id:string)=>void;onBrowse:()=>void;onAdd:()=>void}){
 const account=useContext(AccountStorageContext),storage=useAccountStorage();
 const [legacyRead,setLegacyRead]=useState<string[]>([]);
 useEffect(()=>{try{const value=JSON.parse(storage.getItem('routino_read_later')||'[]');setLegacyRead(Array.isArray(value)?value.filter(id=>typeof id==='string'):[]);}catch{setLegacyRead([]);}},[account]);
 const saved=links.filter(isReadingLink),waiting=saved.filter(link=>readingStatus(link,legacyRead.includes(link.id))!=='read');
 const next=[...waiting].sort((a,b)=>compareSavedLinks(a,b,'priority',legacyRead))[0];
 return <section aria-label="Saved for Later overview" className="overview-standard-card rounded-2xl border border-line bg-white p-4 shadow-card"><div className="flex items-center gap-2.5"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-forest/5 text-forest"><Bookmark size={16} aria-hidden="true"/></span><div className="min-w-0 flex-1"><h3 className="text-sm font-semibold">Saved for Later</h3><p className="mt-0.5 text-[11px] text-muted">{waiting.length} to review · {saved.length-waiting.length} reviewed</p></div><button type="button" aria-label="Save a link from Overview" className="btn-theme grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line" onClick={onAdd}><Plus size={16} aria-hidden="true"/></button></div><div role="region" aria-label="Next saved item" tabIndex={0} className="overview-card-scroll">{next?<button type="button" aria-label={`Review ${next.title}`} onClick={()=>onOpen(next.id)} className="saved-overview-next btn-theme mt-3 flex min-h-11 w-full items-center gap-2 rounded-xl bg-stone-50 p-2.5 text-left"><span className="min-w-0 flex-1"><span className="block text-[10px] text-muted">Next to review</span><span className="mt-0.5 block truncate text-xs font-medium">{next.title}</span></span><ArrowUpRight size={14} className="shrink-0 text-forest" aria-hidden="true"/></button>:<p className="mt-3 text-[11px] text-muted">{saved.length?'Nothing waiting to review.':'Save a reel, video or article for later.'}</p>}</div><button type="button" onClick={onBrowse} className="btn-theme-quiet self-start max-w-full text-left mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-[11px] font-semibold text-forest">Open Saved for Later <ArrowUpRight size={12} aria-hidden="true"/></button></section>;
}
