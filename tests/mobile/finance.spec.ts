import {tmpdir} from 'node:os';
import {buildFinance,type FinanceRows} from '../../lib/finance';
import {SEED_TRACKERS_DATA} from '../../lib/trackersSeed';
import {expect,test,type Page,type TestInfo} from '@playwright/test';
import {mergeCollection} from '../../lib/collectionChanges';
import {mergeTaskRecords} from '../../lib/taskMerge';
import {defaultFocusPreferences} from '../../lib/focusWorkspace';
import {encryptPayload} from '../../lib/crypto';
test.use({timezoneId:'Asia/Kolkata'});
const account='workflow-demo@example.test';
const cells=(...values:unknown[])=>values.map(v=>v===null?null:{v});
const holdings=(name:string,price:number,units:number):FinanceRows=>[cells('Name','Symbol','Category','Sub-cateogry',null,null,null,null,'Remarks','Total',price*units),cells(name,'DEMO:'+name,'Equity','Demo',price,units,price*units)];
const financeTables={'Monthly Budget':[cells('Item name','Amount'),cells('Total',1000),cells('FIRE number (28x)',336000)],'Stocks':holdings('Example stock',10,10),'MF':holdings('Example fund',20,5),'Mummy MF ':holdings('Example parent fund',30,2),'Ideal Allocation':[cells('Item','Type','Category','Percentage'),cells('Cash','Asset','Cash',0.2),cells('Indian Stocks','Asset','Equity',0.4),cells('Indian Equity MF','Asset','Equity',0.4)],'Current Networth':[cells('Category','Item','Demo sheet date','Current Allocation','Ideal Allocation','Difference','Diff Amount','Total',250),cells('Cash','Cash',50),cells('Equity','Indian Stocks',100),cells('Equity','Indian Equity MF',100)]};

const task={estimatedMinutes:60,projectName:'Demo project',tags:['opportunity'],opportunityProgress:{stage:'Applied',followUpDate:'2026-12-03'},milestone:'First draft',dueDate:'2026-12-03',id:'demo-task',title:'Prepare project outline',meta:'Work',checked:false,priority:false,createdAt:Date.parse('2026-12-01T09:00:00Z')};
const habit={id:'demo-habit',name:'Read a chapter',icon:'book',streak:0,completedDates:['2026-11-30','2026-12-02']};
const note={id:'demo-note',title:'Project notes',content:'Original project outline.',updatedAt:Date.parse('2026-12-01T09:00:00Z')};
const plan={id:'demo-plan',name:'Example Music',planName:'Demo plan',amount:100,currency:'INR',cycle:'monthly',status:'active',category:'Music',notes:'Fictional subscription',renewalDate:'2026-12-05',documents:[{id:'demo-doc',name:'Example music invoice.pdf',pathname:'subscription-documents/0000000000000000000000000000000000000000000000000000000000000000/00000000-0000-0000-0000-000000000001',contentType:'application/pdf',uploadedAt:'2026-12-01T10:00:00Z'}],payments:[{date:'2026-11-05',amount:100,journal:'manual',rowId:'demo-receipt',notes:'Fictional payment'}]};
async function setup(page:Page,tab='overview'){
 await page.clock.install({time:new Date('2026-12-03T12:00:00+05:30')});
 const encrypted=await encryptPayload(JSON.stringify({text:'Private demo body'}),'demo-pin');
 const remote:any={tasks:[task],notes:[note,{id:'vault-demo',title:'Private demo',content:encrypted,isEncrypted:true,updatedAt:note.updatedAt}],habits:[habit],customEvents:[],quickLinks:[{id:'shortcut-linkedin',title:'Example LinkedIn',url:'https://www.linkedin.com/in/example-person/',subtitle:'Fictional profile',iconName:'link',available:true,readLater:false},{id:'shortcut-github',title:'GitHub shortcut',url:'https://github.com/example/demo',subtitle:'Developer docs repo',iconName:'github',available:true},{id:'shortcut-other',title:'Other shortcut',url:'https://example.test/shortcut',subtitle:'Shortcut only',iconName:'link',available:true,readLater:false},{id:'saved-a',title:'Demo article',url:'https://example.test/article',subtitle:'Fictional link',available:true,readLater:true,readingStatus:'unread'},{id:'saved-b',title:'Other article',url:'https://example.test/other',subtitle:'Unchanged link',available:true,readLater:true,readingStatus:'unread'}],taskTemplates:[],workspacePreferences:[],focusRecords:[defaultFocusPreferences,{id:'demo-session',kind:'session',taskId:task.id,taskTitle:task.title,minutes:25,completedAt:'2026-12-02T10:00:00+05:30'}],coreRevision:1};
 let trackerWrites=0, exports=0, financeCalls=0, financeFailure=0, incomplete=false;
 await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url());if(url.origin!=='http://127.0.0.1:3198')return route.abort();
 if(url.pathname==='/api/subscription-documents')return route.fulfill({body:'%PDF-1.4 demo',contentType:'application/pdf'});
 if(url.pathname==='/api/trackers/sync'){const row={id:'comparison',year:2026,month:12,dateStr:'2026-12-02',item:'Demo groceries',category:'Food',amount:120};const journal={key:'2026',title:'2026 Demo journal',year:2026,totalSpent:120,totalIncome:0,expenses:[row]};return route.fulfill({json:{success:true,data:{...SEED_TRACKERS_DATA,isLive:true,syncAccount:account,journals:{'2026':journal,'2025':{...journal,key:'2025',title:'2025 Demo journal',year:2025,expenses:[{...row,year:2025,amount:80}]}},expenses:[row]}}});}
 if(url.pathname==='/api/finance'){
 financeCalls++;expect(req.method()).toBe('GET');if(financeFailure)return route.fulfill({status:financeFailure,json:{error:financeFailure===403?'Finance access is not configured for this account.':'Could not refresh the finance spreadsheet. Previously loaded values are unchanged.'}});
 const tables=structuredClone(financeTables);if(incomplete){tables.MF[1][4]=null;tables.MF[1][6]=null;tables.MF[0][10]=null;}
 return route.fulfill({json:{data:buildFinance(tables,account,'fictional-finance-sheet-1234567890',new Date())}});
 }
 if(url.pathname==='/api/user-data'){
  if(req.method()==='POST'){const b=req.postDataJSON();for(const key of ['tasks','notes','habits','focusRecords','workspacePreferences','customEvents','quickLinks','taskTemplates'])if(b[key])remote[key]=key==='tasks'&&b.replaceTaskIds?mergeTaskRecords(remote.tasks,b.tasks,b.replaceTaskIds,b.deletedTaskIds||[]):b.collectionChanges?.[key]?mergeCollection(remote[key],b[key],b.collectionChanges[key]):b[key];return route.fulfill({json:{success:true,revision:++remote.coreRevision,savedAt:new Date().toISOString()}});}
  return route.fulfill({json:{authenticated:true,email:account,exists:true,data:remote}});
 }
 if(url.pathname==='/api/tracker-workspace'){if(req.method()==='POST')trackerWrites++;return route.fulfill({json:{email:account,data:{subscriptions:[plan],airtel:{plan:null,records:[],deletedIds:[]},subscriptionJournalImported:true},revision:1}});}
 if(url.pathname==='/api/dashboard')return route.fulfill({json:{connected:true,user:{name:'Demo',email:account},events:[{id:'demo-event',summary:'Example planning session',start:{dateTime:'2026-12-03T10:00:00+05:30'},end:{dateTime:'2026-12-03T11:00:00+05:30'},source:'google',tag:'WORK'}],unread:[]}});
 if(url.pathname==='/api/data-health')return route.fulfill({json:{checkedAt:new Date().toISOString(),issues:[{id:'task-date:demo-task',level:'review',title:task.title,detail:'No due date.',target:{kind:'task',id:task.id}},{id:'missing',level:'review',title:'Deleted source',detail:'Source changed.',target:{kind:'task',id:'missing'}}],files:{total:0,checked:0,available:0,backedUp:0,unavailable:0,unchecked:0}}});
 if(!['GET','HEAD'].includes(req.method()))return route.abort();return route.continue();});
 await page.goto(`/dashboard?tab=${tab}`);
 await expect.poll(()=>page.evaluate(account=>JSON.parse(localStorage.getItem(`routino_tasks:account:${account}`)||'[]').some((item:any)=>item.id==='demo-task'),account)).toBe(true);
 return {remote,getFinanceCalls:()=>financeCalls,setFailure:(status:number)=>{financeFailure=status;},setIncomplete:()=>{incomplete=true;}};
}


async function captureFinance(page:Page,info:TestInfo,name:string){
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
 if(['desktop','iphone-15-safari'].includes(info.project.name))await page.screenshot({path:`${tmpdir()}/routino-finance-${name}-${info.project.name}.png`});
}
test('Finance navigation, separate portfolios and source links are read only',async({page},info)=>{
 const {remote,getFinanceCalls}=await setup(page);const before=JSON.stringify({tasks:remote.tasks,notes:remote.notes,quickLinks:remote.quickLinks,workspacePreferences:remote.workspacePreferences});expect(getFinanceCalls()).toBe(0);
 const menu=page.getByRole('button',{name:'Open menu',exact:true});if(await menu.isVisible())await menu.click();await page.getByRole('button',{name:'Finance',exact:true}).click();await expect(page).toHaveURL(/tab=finance/);
 const view=page.getByLabel('Finance workspace',{exact:true});await expect(view.getByRole('heading',{name:'My investments',exact:true})).toBeVisible();await expect(view.getByRole('heading',{name:'Mother’s investments',exact:true})).toBeVisible();await expect(view.getByText('₹200.00',{exact:true})).toBeVisible();await expect(view.getByText('₹60.00',{exact:true})).toBeVisible();await expect(view.getByText('₹260.00',{exact:true})).toHaveCount(0);
 const types=view.getByRole('region',{name:'My investment types'});await expect(types.getByRole('button',{name:/^Stocks/})).toContainText('₹100.00');await expect(types.getByRole('button',{name:/^Mutual funds/})).toContainText('₹100.00');await types.getByRole('button',{name:/^Stocks/}).click();await expect(view.getByLabel('Holding type',{exact:true})).toHaveValue('Stocks');await expect(view.getByRole('article')).toHaveCount(1);await expect(view.getByRole('heading',{name:'Example stock',exact:true})).toBeVisible();await view.getByRole('button',{name:'Overview',exact:true}).click();
 await expect(view.getByRole('region',{name:'FIRE summary'})).toContainText('₹3,36,000.00');await expect(view.getByRole('region',{name:'FIRE summary'})).toContainText('28× annual');
 await captureFinance(page,info,'overview');await view.getByRole('button',{name:'Show combined value',exact:true}).click();await expect(view.getByText('₹260.00',{exact:false})).toBeVisible();
 await view.getByRole('button',{name:'My holdings',exact:true}).click();await view.getByRole('textbox',{name:'Search finance holdings',exact:true}).fill('stock');await expect(view.getByRole('article')).toHaveCount(1);await expect(view.getByRole('heading',{name:'Example stock',exact:true})).toBeVisible();await expect(view.getByRole('link',{name:'Open Example stock in spreadsheet',exact:true})).toHaveAttribute('href',/#gid=1944409347&range=A2:I2/);
 await view.getByRole('textbox',{name:'Search finance holdings',exact:true}).fill('');await view.getByLabel('Holding type',{exact:true}).selectOption('Mutual funds');await expect(view.getByRole('heading',{name:'Example fund',exact:true})).toBeVisible();await expect(view.getByRole('heading',{name:'Example stock',exact:true})).toHaveCount(0);
 await view.getByRole('button',{name:'Mother’s holdings',exact:true}).click();await expect(view.getByRole('heading',{name:'Example parent fund',exact:true})).toBeVisible();await captureFinance(page,info,'holdings');
 await view.getByRole('button',{name:'Allocation',exact:true}).click();await expect(view.getByText('Actual 20%',{exact:true})).toBeVisible();await captureFinance(page,info,'allocation');
 expect(JSON.stringify({tasks:remote.tasks,notes:remote.notes,quickLinks:remote.quickLinks,workspacePreferences:remote.workspacePreferences})).toBe(before);expect(await page.evaluate(()=>Object.values(localStorage).join(' ').includes('Example parent fund'))).toBe(false);
 await page.keyboard.press('Escape');await page.keyboard.press('Meta+k');await page.getByRole('textbox',{name:'Search workspace',exact:true}).fill('finance');await expect(page.getByRole('button',{name:/Open Finance/})).toBeVisible();
});
test('Finance retains the last snapshot after a failed refresh and clears it after access denial',async({page})=>{
 const {setFailure,setIncomplete}=await setup(page,'finance');const view=page.getByLabel('Finance workspace',{exact:true});await expect(view.getByText('₹200.00',{exact:true})).toBeVisible();setFailure(503);await view.getByRole('button',{name:'Refresh Finance',exact:true}).click();await expect(view.getByRole('alert')).toContainText('Showing the last successful refresh');await expect(view.getByText('₹200.00',{exact:true})).toBeVisible();setFailure(0);setIncomplete();await view.getByRole('button',{name:'Refresh Finance',exact:true}).click();await expect(view.getByText('Incomplete',{exact:true})).toHaveCount(2);await expect(view.getByRole('region',{name:'My investment types'}).getByRole('button',{name:/^Mutual funds/})).toContainText('Incomplete');await expect(view.getByRole('region',{name:'My investment types'}).getByRole('button',{name:/^Stocks/})).toContainText('₹100.00');await expect(view.getByText(/Known subtotal ₹100.00/)).toBeVisible();await view.getByRole('button',{name:'My holdings',exact:true}).click();await expect(view.getByText(/Quote unavailable/)).toBeVisible();setFailure(403);await view.getByRole('button',{name:'Refresh Finance',exact:true}).click();await expect(view.getByRole('alert')).toContainText('not configured for this account');await expect(view.getByRole('heading',{name:'Example fund',exact:true})).toHaveCount(0);await expect(view.getByRole('link',{name:'Open spreadsheet'})).toHaveCount(0);
});
