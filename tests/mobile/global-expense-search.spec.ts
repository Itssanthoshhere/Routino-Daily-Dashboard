import { expect, test } from '@playwright/test';
import { SEED_TRACKERS_DATA } from '../../lib/trackersSeed';
const account='expense-search@example.test';
const row={id:'shared-id',year:2025,month:2,day:3,dateStr:'2025-02-03',item:'Example train ticket',category:'Travel',amount:123,notes:'Weekend journey'};
const journal={key:'2025',title:'2025 Expense Journal',year:2025,totalSpent:123,totalIncome:0,expenses:[row,...Array.from({length:70},(_,i)=>({...row,id:`other-${i}`,item:`Other purchase ${i}`,dateStr:'2025-12-03',month:12,day:3,notes:'Different entry'}))]};
const journals={'2025':journal,'2026':{...journal,key:'2026',title:'2026 Expense Journal',year:2026,expenses:[{...row,year:2026,dateStr:'2026-02-03'}]}};
const data={...SEED_TRACKERS_DATA,isLive:true,syncAccount:account,journals,expenses:journals['2026'].expenses};
test('global expense search opens the correct year and exact row without writes',async({page})=>{
 let writes=0;
 await page.route('**/*',route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!=='http://127.0.0.1:3198')return route.abort();
  if(!['GET','HEAD'].includes(req.method())){writes++;return route.abort();}
  if(url.pathname==='/api/dashboard')return route.fulfill({json:{connected:true,user:{name:'Demo',email:account},events:[],unread:[]}});
  if(url.pathname==='/api/user-data')return route.fulfill({json:{authenticated:true,email:account,exists:true,data:{tasks:[],notes:[],habits:[],customEvents:[],quickLinks:[],coreRevision:1}}});
  if(url.pathname==='/api/trackers/sync')return route.fulfill({json:{success:true,data}});
  if(url.pathname==='/api/tracker-workspace')return route.fulfill({json:{email:account,data:{subscriptions:[],airtel:{plan:null,records:[],deletedIds:[]},subscriptionJournalImported:true},revision:1}});
  return route.continue();
 });
 await page.goto('/dashboard?tab=overview');
 await expect.poll(()=>page.evaluate(account=>!!localStorage.getItem(`routino_tasks:account:${account}`),account)).toBe(true);
 await page.keyboard.press('ControlOrMeta+k');
 const search=page.getByRole('textbox',{name:'Search workspace',exact:true});
 await search.fill('weekend');
 const target=page.getByRole('button').filter({hasText:'Example train ticket'}).filter({hasText:'2025 Expense Journal'});
 await expect(target).toBeVisible();
 await expect(page.getByRole('button').filter({hasText:'Example train ticket'}).filter({hasText:'2026 Expense Journal'})).toBeVisible();
 await target.click();
 await expect(page).toHaveURL(/sub=expenses/);
 await expect(page.getByRole('status').filter({hasText:'Transaction opened from global search · 2025 Expense Journal'})).toBeVisible();
 await expect(page.getByText('Example train ticket',{exact:true}).filter({visible:true})).toBeVisible();
 await expect(page.getByText('Other purchase 0',{exact:true}).filter({visible:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Show all journal transactions',exact:true}).click();
 await expect(page.getByText('Other purchase 0',{exact:true}).filter({visible:true})).toBeVisible();
 expect(writes).toBe(0);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});
