export type SearchFilters={kind:string;from:string;to:string;tag:string;status:string;attachment:string;minAmount?:string;maxAmount?:string};
export const emptySearchFilters:SearchFilters={kind:'all',from:'',to:'',tag:'',status:'',attachment:'all',minAmount:'',maxAmount:''};
export const hasSearchFilters=(filters:SearchFilters)=>Object.keys(filters).some(key=>(filters[key as keyof SearchFilters]||'')!==(emptySearchFilters[key as keyof SearchFilters]||''));
export function amountRangeError(filters: SearchFilters): string | null {
  const valid = (text: string | undefined) => !text || (text.trim() !== '' && Number.isFinite(Number(text)) && Number(text) >= 0 && Number(text) <= 1e12);
  if (!valid(filters.minAmount) || !valid(filters.maxAmount)) return 'Enter non-negative amounts up to 1 trillion.';
  if (filters.minAmount && filters.maxAmount && Number(filters.minAmount) > Number(filters.maxAmount)) return 'Maximum amount must be at least the minimum.';
  return null;
}
export function matchesSearchFilters(row:{kind:string;amount?:number;date?:string;tags?:string[];status?:string;attachment?:boolean},filters:SearchFilters){return !amountRangeError(filters)&&(!(filters.minAmount||filters.maxAmount)||(row.kind==='expense'&&Number.isFinite(row.amount)&&(!filters.minAmount||row.amount!>=Number(filters.minAmount))&&(!filters.maxAmount||row.amount!<=Number(filters.maxAmount))))&&(filters.kind==='all'||filters.kind===row.kind)&&(!filters.from||!!row.date&&row.date>=filters.from)&&(!filters.to||!!row.date&&row.date<=filters.to)&&(!filters.tag||(row.tags||[]).some(tag=>tag.toLowerCase().includes(filters.tag.trim().toLowerCase())))&&(!filters.status||(row.status||'').toLowerCase()===filters.status.trim().toLowerCase())&&(filters.attachment==='all'||!!row.attachment===(filters.attachment==='yes'));}
export function searchDate(timestamp:number|undefined){if(!timestamp||!Number.isFinite(timestamp))return '';const d=new Date(timestamp);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
