"use client";
import {useState} from 'react';
import type {QuickLink} from '@/types/dashboard';
import {savedLinkUrl} from '@/lib/savedLinks';
export function SavedLinkReviewQueue({links,onReview}:{links:QuickLink[];onReview:(link:QuickLink)=>void}) {
 const [open,setOpen]=useState(false),[skipped,setSkipped]=useState<string[]>([]);
 const current=links.find(link=>!skipped.includes(link.id));
 const button='btn-theme min-h-11 rounded-lg border border-line bg-white px-3 py-2 text-xs';
 return <section className="mt-3 rounded-xl border border-line p-3 text-xs" aria-label="Saved link review queue"><button type="button" aria-expanded={open} className={button} onClick={()=>{setOpen(!open);if(!open)setSkipped([]);}}>{open?'Close review queue':'Start review queue'}</button>{open&&<div className="mt-3 space-y-3"><p className="text-muted">Unreviewed links in your current filtered order. Next skips for this session; only Mark reviewed changes the saved status.</p>{current?<><h4 className="break-words font-semibold">{current.title}</h4><p className="break-words text-muted">{current.subtitle}</p><div className="flex flex-wrap gap-2">{savedLinkUrl(current.url)&&<a href={savedLinkUrl(current.url)!.href} target="_blank" rel="noopener noreferrer" className={button}>Open original</a>}<button type="button" className={button} onClick={()=>onReview(current)}>Mark reviewed & next</button><button type="button" className={button} onClick={()=>setSkipped(ids=>[...ids,current.id])}>Next without changing status</button></div></>:<p role="status">Queue finished for this view. Close and restart to revisit skipped links.</p>}</div>}</section>;
}
