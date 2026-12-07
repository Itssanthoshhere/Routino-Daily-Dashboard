import type {TypingSession,TypingSource} from '@/lib/typingPractice';
import {typingSources} from '@/lib/typingPractice';
import {isSubscriptionDate} from '@/lib/subscriptionValidation';
export type TypingSourceSummary={id:string;source:TypingSource;scope:string;observedAt:string;periodLabel:string;durationSeconds?:number;wpm?:number;accuracy?:number};
const metric=(n:unknown,max:number)=>n===undefined||typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=max;
export function validTypingSummaries(value:unknown){return value===undefined||Array.isArray(value)&&value.length<=50&&new Set(value.map(s=>s?.id)).size===value.length&&value.every(s=>s&&typeof s.id==='string'&&s.id.length>0&&s.id.length<=100&&typingSources.includes(s.source)&&typeof s.scope==='string'&&s.scope.trim().length>0&&s.scope.length<=80&&typeof s.periodLabel==='string'&&s.periodLabel.length>0&&s.periodLabel.length<=120&&typeof s.observedAt==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(s.observedAt)&&isSubscriptionDate(s.observedAt.slice(0,10))&&Number.isFinite(Date.parse(s.observedAt))&&metric(s.durationSeconds,1000000000)&&metric(s.wpm,1000)&&metric(s.accuracy,100));}
export function dailyTypingStats(sessions:TypingSession[]){
 const days=new Map<string,TypingSession[]>();
 for(const session of sessions){const rows=days.get(session.date)||[];rows.push(session);days.set(session.date,rows);}
 return Array.from(days.entries()).sort(([a],[b])=>a.localeCompare(b)).map(([date,rows])=>{
  const speeds=rows.flatMap(r=>r.wpm===undefined?[]:[r.wpm]);
  const accuracy=rows.flatMap(r=>r.accuracy===undefined?[]:[r.accuracy]);
  return {date,count:rows.length,wpm:speeds.length?speeds.reduce((a,b)=>a+b,0)/speeds.length:null,accuracy:accuracy.length?accuracy.reduce((a,b)=>a+b,0)/accuracy.length:null,seconds:rows.reduce((n,r)=>n+(r.durationSeconds||0),0),timed:rows.filter(r=>r.durationSeconds!==undefined).length};
 });
}
export function formatTypingTime(seconds:number){const minutes=Math.floor(seconds/60),hours=Math.floor(minutes/60);return hours?`${hours}h ${minutes%60}m`:minutes?`${minutes}m`:`${Math.floor(seconds)}s`;}
