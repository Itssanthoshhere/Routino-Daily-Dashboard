import {test,expect} from '@playwright/test';
test.use({timezoneId:'Asia/Kolkata'});
test('database archive shows old activity, partial coverage and resume without changing outings or filters',async({page},info)=>{
 await page.clock.setFixedTime(new Date('2026-12-08T12:00:00+05:30'));
 const email='archive-demo@example.test';let complete=false,posts=0,fail=false,failRead=false;
 const event=(id:string,summary:string,day:string)=>({id,summary,source:'google',calendarId:'demo',calendarSummary:'Demo activity',start:{dateTime:day+'T10:00:00+05:30'},end:{dateTime:day+'T11:00:00+05:30'}});
 const old=event('old','Typing history from 2019','2019-02-03'),future=event('future','Upcoming project session','2027-01-01');
 const snapshot=(cursor=false)=>({enrolled:true,events:cursor?[future]:[old],nextCursor:cursor?null:'page-two',coverage:cursor?null:{complete,catalogComplete:true,count:2,earliest:'2019-02-03T10:00:00+05:30',latest:'2027-01-01T10:00:00+05:30',sources:[{name:'Demo activity',calendar_id:'demo',complete,pages:complete?2:1,last_checked_at:null,error:false}]}});
 await page.route('**/*',route=>{
  const req=route.request(),url=new URL(req.url());if(url.origin!=='http://127.0.0.1:3198')return route.abort();
  if(url.pathname==='/api/calendar/history'){
   if(req.method()==='POST'){posts++;expect(req.postDataJSON().action).toBe('continue');if(fail)return route.fulfill({status:503,json:{error:'Synthetic interruption; resume the saved page.'}});return route.fulfill({json:{...snapshot(),worked:false}});}
   if(failRead && url.searchParams.has('cursor'))return route.fulfill({status:503,json:{error:'Synthetic later-page failure'}});
   return route.fulfill({json:snapshot(!!url.searchParams.get('cursor'))});
  }
  if(url.pathname==='/api/user-data'&&req.method()==='POST')return route.fulfill({json:{success:true,revision:2,savedAt:new Date().toISOString(),dbStatus:{configured:true}}});
  if(url.pathname==='/api/user-data')return route.fulfill({json:{authenticated:true,email,exists:true,data:{tasks:[],notes:[],habits:[],customEvents:[],quickLinks:[],workspacePreferences:[],coreRevision:1}}});
  if(url.pathname==='/api/dashboard')return route.fulfill({json:{connected:true,user:{email,name:'Demo'},events:[],unread:[]}});
  if(url.pathname==='/api/tracker-workspace')return route.fulfill({json:{email,revision:1,dbStatus:{configured:true},data:{subscriptions:[],airtel:{records:[],plan:null,deletedIds:[]},subscriptionJournalImported:true}}});
  if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{error:'Synthetic unused service'}});
  return route.continue();
 });
 await page.goto('/dashboard?tab=time-audit');
 const log=page.getByRole('region',{name:'Activity event log',exact:true});
 await expect(page.getByText('Partial history · 0 of 1 calendars complete',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:'All Loaded',exact:true}).click();
 await page.getByRole('combobox',{name:'Sort events',exact:true}).selectOption('oldest');
 await expect(page.getByText(/2019.*2027/).first()).toBeVisible();
 await expect(log.getByText('Typing history from 2019',{exact:true})).toBeVisible();
 await expect(log.getByText('Upcoming project session',{exact:true})).toBeVisible();
 await expect(page.getByRole('button',{name:'Review outings',exact:true})).toBeVisible();
 await page.getByPlaceholder('Search events...', {exact:true}).fill('2019');await expect(log.getByText('Upcoming project session',{exact:true})).toHaveCount(0);
 fail=true;await page.getByRole('button',{name:'Resume / check changes',exact:true}).click();await expect(page.getByRole('alert').filter({hasText:'Synthetic interruption'})).toBeVisible();
 await expect(log.getByText('Typing history from 2019',{exact:true})).toBeVisible();
 fail=false;complete=true;await page.getByRole('button',{name:'Retry loading history',exact:true}).click();await expect(page.getByText('History backfill complete',{exact:false})).toBeVisible();
 await expect.poll(()=>posts).toBeGreaterThanOrEqual(3);await expect(page.getByPlaceholder('Search events...', {exact:true})).toHaveValue('2019');
 await page.getByPlaceholder('Search events...', {exact:true}).fill('');
 failRead=true;await page.getByRole('button',{name:'Resume / check changes',exact:true}).click();
 await expect(page.getByRole('alert').filter({hasText:'Synthetic later-page failure'})).toBeVisible();
 await expect(log.getByText('Upcoming project session',{exact:true})).toBeVisible();
 failRead=false;await page.getByRole('button',{name:'Retry loading history',exact:true}).click();
 await expect(page.getByRole('button',{name:'Resume / check changes',exact:true})).toBeVisible();
 if(info.project.name==='desktop')await page.getByRole('region',{name:'Google Calendar history'}).screenshot({path:info.outputPath('calendar-history.png')});
});


test('fresh dashboard release rendering and read-only calendar retry',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 let failed=true,posts=0; let releaseRead!:()=>void; const readGate=new Promise<void>(resolve=>{releaseRead=resolve;}); const email='history-retry@example.test';
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!=='http://127.0.0.1:3198')return route.abort();
  if(url.pathname==='/api/calendar/history'){
   if(req.method()==='POST'){posts++;return route.abort();}
   if(failed) await readGate;
   return failed?route.fulfill({status:503,json:{error:'Synthetic read failure'}}):route.fulfill({json:{enrolled:false,events:[],coverage:null,nextCursor:null}});
  }
  if(url.pathname==='/api/user-data')return route.fulfill({json:{authenticated:true,email,exists:true,data:{tasks:[],notes:[],habits:[],customEvents:[],quickLinks:[],workspacePreferences:[],coreRevision:1}}});
  if(url.pathname==='/api/dashboard')return route.fulfill({json:{connected:true,user:{email,name:'Mock'},events:[],unread:[]}});
  if(url.pathname==='/api/tracker-workspace')return route.fulfill({json:{email,revision:1,dbStatus:{configured:true},data:{subscriptions:[],airtel:{records:[],plan:null,deletedIds:[]},subscriptionJournalImported:true}}});
  if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{error:'Mock unused service'}});
  return route.continue();
 });
 await page.goto('/dashboard?tab=time-audit');
 const panel=page.getByRole('region',{name:'Google Calendar history',exact:true});
 // Complete account/bootstrap mounting before testing a fresh reload. Otherwise the reload can abort that setup.
 await expect(panel.getByText('Reading saved history…',{exact:true})).toBeVisible({timeout:15000});
 const response=await page.reload();
 const html=await response!.text();const serverHeading=await page.evaluate(h=>new DOMParser().parseFromString(h,'text/html').querySelector('#release-highlights-title')?.textContent,html);
 await expect(panel.getByText('Reading saved history…',{exact:true})).toBeVisible({timeout:15000});releaseRead();
 await expect(panel.getByRole('alert')).toContainText('Could not finish reading saved history');
 await expect(panel.getByRole('button',{name:'Retry loading history',exact:true})).toBeEnabled();
 failed=false;await panel.getByRole('button',{name:'Retry loading history',exact:true}).click();
 await expect(panel.getByRole('button',{name:'Load full Google history',exact:true})).toBeEnabled();expect(posts).toBe(0);
 const whatsNew=page.getByRole('button',{name:/What’s new/}).first();
 if(!await whatsNew.isVisible())await page.getByRole('button',{name:'Workspace tools',exact:true}).click();
 await whatsNew.click();const dialog=page.getByRole('dialog');
 expect(await dialog.locator('#release-highlights-title').textContent()).toBe(serverHeading);
 const search=dialog.getByRole('searchbox',{name:'Search the timeline',exact:true});
 await search.fill('2026-12-08');
 await expect(dialog.locator('ol > li')).toHaveCount(2);
 await expect(dialog.locator('ol')).toContainText('A durable Time Audit archive');
 await expect(dialog.locator('ol')).toContainText('More reliable background refreshes');
 await search.fill('Edclub');await expect(dialog.locator('ol mark').first()).toBeVisible();
 expect(errors.filter(e=>/hydrat|same key|unique.*key|didn.t match/i.test(e))).toEqual([]);
});
