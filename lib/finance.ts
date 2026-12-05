/** Read-only values from the configured finance workbook. Never treat a missing quote as zero. */
export type FinanceCell = { v?: unknown; f?: string | null } | null;
export type FinanceRows = FinanceCell[][];
export type Holding = { id: string; name: string; symbol: string; category: string; subcategory: string; units: number | null; price: number | null; value: number | null; reportedValue: number | null; issue: string | null; sheet: 'Stocks' | 'MF' | 'Mummy MF '; row: number };
export type Portfolio = { holdings: Holding[]; knownValue: number; total: number | null; missing: number; reportedTotal: number | null; reconciled: boolean };
export type FinanceAllocation = { item: string; category: string; type: 'Asset' | 'Liability'; target: number | null; value: number | null };
export type FinanceSnapshot = { account: string; fetchedAt: string; spreadsheetUrl: string; my: Portfolio; mother: Portfolio; allocation: FinanceAllocation[]; sheetTotal: number | null; sheetDate: string | null; fire: { monthlyBudget: number | null; annualBudget: number | null; target: number | null; multiplier: number | null }; notices: string[] };
export function financeNumber(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  const text = value.trim().replace(/₹|INR|\s|,/g, '');
  return /^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) && Number.isFinite(Number(text)) ? Number(text) : null;
}
const text = (cell: FinanceCell | undefined) => typeof cell?.v === 'string' ? cell.v.trim() : '';
const number = (cell: FinanceCell | undefined) => financeNumber(cell?.v);
const key = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');
export function financeHoldings(rows: FinanceRows, sheet: Holding['sheet']): Holding[] {
  if (text(rows[0]?.[0]) !== 'Name' || text(rows[0]?.[1]) !== 'Symbol' || text(rows[0]?.[2]) !== 'Category') throw new Error('Holdings layout changed');
  return rows.slice(1).flatMap((cells, index) => {
    const name = text(cells[0]), symbol = text(cells[1]);
    if (!name && !symbol && number(cells[5]) === null) return [];
    const units = number(cells[5]), price = number(cells[4]), reportedValue = number(cells[6]);
    let issue = !name || !symbol ? 'Holding identity incomplete' : units === null || units < 0 ? 'Units unavailable or invalid' : price === null || price < 0 || price === 0 && units > 0 ? 'Quote unavailable' : null;
    const computed = units !== null && units >= 0 && price !== null && price >= 0 ? units * price : null;
    if (!issue && computed !== null && reportedValue !== null && Math.abs(computed - reportedValue) > Math.max(0.02, Math.abs(computed) * 1e-9)) issue = 'Sheet amount does not match price × units';
    return [{ id: `${sheet}:${index+2}`, sheet, row:index+2, name:name || 'Unnamed holding', symbol, category:text(cells[2]), subcategory:text(cells[3]), units, price, value:issue ? null : computed, reportedValue, issue }];
  });
}
export function financePortfolio(holdings: Holding[], reportedTotal: number | null): Portfolio {
  const knownValue = holdings.reduce((sum, holding) => sum + (holding.value ?? 0), 0), missing = holdings.filter(h=>h.value === null).length;
  if (!Number.isFinite(knownValue)) throw new Error('Invalid portfolio total');
  return { holdings, knownValue, missing, total: missing ? null : knownValue, reportedTotal, reconciled: !missing && reportedTotal !== null && Math.abs(knownValue-reportedTotal) <= 0.02 };
}
export function buildFinance(tables: Record<'Stocks'|'MF'|'Mummy MF '|'Ideal Allocation'|'Current Networth'|'Monthly Budget', FinanceRows>, account: string, spreadsheetId: string, now = new Date()): FinanceSnapshot {
  const stocks=tables.Stocks, mf=tables.MF, mother=tables['Mummy MF '], ideal=tables['Ideal Allocation'], net=tables['Current Networth'];
  if(text(ideal[0]?.[0])!=='Item'||text(ideal[0]?.[1])!=='Type'||text(net[0]?.[0])!=='Category'||text(net[0]?.[1])!=='Item') throw new Error('Summary layout changed');
  const reportedMyStocks=number(stocks[0]?.[10]),reportedMyMf=number(mf[0]?.[10]);
  const my=financePortfolio([...financeHoldings(stocks,'Stocks'),...financeHoldings(mf,'MF')],reportedMyStocks!==null&&reportedMyMf!==null?reportedMyStocks+reportedMyMf:null);
  const parent=financePortfolio(financeHoldings(mother,'Mummy MF '),number(mother[0]?.[10]));
  const allocation:FinanceAllocation[]=ideal.slice(1).flatMap(row=>{
    const type=text(row[1]);if(type!=='Asset'&&type!=='Liability')return [];
    const item=text(row[0]),match=net.slice(1).find(n=>key(text(n[1]))===key(item));
    return [{item,category:text(row[2]),type,target:number(row[3]),value:match?number(match[2]):null}];
  });
  const budget=tables['Monthly Budget'];
  if(text(budget?.[0]?.[0])!=='Item name')throw new Error('Budget layout changed');
  const validAmount=(value:number|null)=>value!==null&&value>=0?value:null;
  const monthlyBudget=validAmount(number(budget.find(row=>key(text(row[0]))==='total')?.[1]));
  const fireRow=budget.find(row=>/^fire number\s*\(\d+(?:\.\d+)?x\)$/i.test(text(row[0])));
  const multiplier=fireRow?Number(text(fireRow[0]).match(/\((\d+(?:\.\d+)?)x\)/i)?.[1]):null;
  const fire={monthlyBudget,annualBudget:monthlyBudget===null?null:monthlyBudget*12,target:validAmount(number(fireRow?.[1])),multiplier:multiplier&&Number.isFinite(multiplier)?multiplier:null};
  const notices:string[]=[];
  if(fire.monthlyBudget===null||fire.target===null)notices.push('Budget or FIRE target is unavailable in Monthly Budget. Missing amounts are not treated as zero.');

  if(my.missing || parent.missing)notices.push('Some holdings have unavailable quotes or invalid values. Totals are marked incomplete; missing amounts are never treated as zero.');
  if(!my.reconciled && !my.missing)notices.push('My holdings do not reconcile with the sheet totals. Review the source before using the summary.');
  if(!parent.reconciled && !parent.missing)notices.push('Mother’s holdings do not reconcile with the sheet total.');
  if(allocation.some(a=>a.value===null))notices.push('Some net-worth categories are blank or unavailable. Allocation coverage is incomplete.');
  return {fire,account,fetchedAt:now.toISOString(),spreadsheetUrl:`https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,my,mother:parent,allocation,sheetTotal:number(net[0]?.[8]),sheetDate:net[0]?.[2]?.f || text(net[0]?.[2]) || null,notices};
}
export function allocationSummary(rows: FinanceAllocation[]) {
  const assets=rows.filter(r=>r.type==='Asset');const known=assets.reduce((sum,r)=>sum+(r.value??0),0);
  const complete=assets.length>0&&assets.every(r=>r.value!==null&&r.value>=0)&&known>0;
  return {known,complete,rows:assets.map(r=>({...r,actual:complete&&r.value!==null?r.value/known:null}))};
}
