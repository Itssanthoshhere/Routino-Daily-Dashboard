import { expect, test } from "@playwright/test";
import { SEED_TRACKERS_DATA } from "../../lib/trackersSeed";

const cacheKey = "routino_trackers_v2:guest";
const plan = { id: "rate-example", name: "Synthetic Music", amount: 59, currency: "INR", cycle: "monthly", status: "active", category: "Example", notes: "Keep original notes", renewalDate: "2026-12-23", lastPaidDate: "2026-11-23", payments: [{ date: "2026-11-23", amount: 69, journal: "Recorded payment", rowId: "manual", notes: "Preserve receipt" }], priceHistory: [{ date: "2026-01-01", amount: 59, currency: "INR", cycle: "monthly" }] };
const other = { ...plan, id: "unrelated-example", name: "Unrelated synthetic plan", amount: 9, payments: [] };
const fixture = { data: { subscriptions: [plan, other], airtel: { records: [], plan: null, deletedIds: [] }, subscriptionJournalImported: true }, revision: 0, pending: false };

test.beforeEach(async ({ page }) => {
  await page.route("**/*", route => {
    const request = route.request();
    if (new URL(request.url()).origin === "http://127.0.0.1:3198" && new URL(request.url()).pathname === "/api/trackers/sync" && request.method() === "GET") return route.fulfill({json:{success:true,data:{...SEED_TRACKERS_DATA,isLive:true,syncAccount:"synthetic@example.test",journals:{"2026":{key:"2026",title:"Example journal",year:2026,totalSpent:69,totalIncome:0,journalSync:"fresh",expenses:[{id:"example-row",year:2026,month:11,day:23,dateStr:"2026-11-23",item:"Synthetic Music",amount:69,category:"Music",notes:"Example successful payment"}]}}}}});
    if (new URL(request.url()).origin !== "http://127.0.0.1:3198" || !["GET", "HEAD"].includes(request.method())) return route.abort();
    return route.continue();
  });
  // Fresh anonymous browser storage only; no signed-in account or server writes.
  await page.addInitScript(({ key, value }) => { if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(value)); }, { key: cacheKey, value: fixture });
  await page.goto("/dashboard?tab=trackers&sub=subscriptions");
  await expect(page.getByRole("heading", { name: "Subscription Manager", exact: true })).toBeVisible();
});

test("journal review cancels safely and explicitly links without adding payments", async ({ page }) => {
  const card = page.locator("#subscription-rate-example");
  await card.getByText("Renewal payment evidence · 1 to review", { exact: true }).click();
  const before = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).data.subscriptions, cacheKey);
  const reviewButton = card.getByRole("button", { name: "Review journal match · 2026 · example-row", exact: true });
  await reviewButton.click();
  const dialog = page.getByRole("dialog", { name: "Review journal evidence", exact: true });
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).data.subscriptions, cacheKey)).toEqual(before);
  await reviewButton.click();
  await dialog.getByRole("button", { name: "Confirm journal link", exact: true }).click();
  await expect(dialog).toBeHidden();
  const after = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).data.subscriptions, cacheKey);
  expect(after).toEqual(before.map((s: typeof plan) => s.id !== plan.id ? s : {...s,payments:s.payments.map(p=>({...p,journalEvidence:{journal:"2026",rowId:"example-row"}}))}));
  await expect(card.getByText("Renewal payment evidence · 0 to review", { exact: true })).toBeVisible();
  await page.reload();
  await expect(card.getByText("Renewal payment evidence · 0 to review", { exact: true })).toBeVisible();
});

test("failed evidence save keeps review open and records unchanged", async ({ page }) => {
  const card = page.locator("#subscription-rate-example");
  await card.getByText("Renewal payment evidence · 1 to review", { exact: true }).click();
  await card.getByRole("button", { name: "Review journal match · 2026 · example-row", exact: true }).click();
  const before = await page.evaluate(key => localStorage.getItem(key), cacheKey);
  await page.evaluate(key => {const original = Storage.prototype.setItem;Storage.prototype.setItem = function(name,value){if(name===key)throw new DOMException("Synthetic quota failure","QuotaExceededError");return original.call(this,name,value);};},cacheKey);
  const dialog = page.getByRole("dialog", { name: "Review journal evidence", exact: true });
  await dialog.getByRole("button", { name: "Confirm journal link", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("Link was not saved");
  expect(await page.evaluate(key => localStorage.getItem(key), cacheKey)).toBe(before);
});

test("receipt shortcut opens review without searching or changing records", async ({ page }) => {
  const card = page.locator("#subscription-rate-example");
  await card.getByText("Renewal payment evidence · 1 to review", { exact: true }).click();
  const before = await page.evaluate(key => localStorage.getItem(key), cacheKey);
  await card.getByRole("button", { name: "Find receipt in Gmail", exact: true }).click();
  await expect(page.getByRole("button", { name: "Search Gmail", exact: true })).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), cacheKey)).toBe(before);
});


test("Airtel import previews without writes and receipt search keeps explicit review",async({page},info)=>{
 await page.goto('/dashboard?tab=trackers&sub=airtel');
 const importer=page.locator('details').filter({has:page.locator('summary').filter({hasText:/^Import Airtel transactions/})}).first();
 await importer.locator(':scope > summary').click();
 const before=await page.evaluate(key=>localStorage.getItem(key),cacheKey);
 await expect(importer.getByRole('button',{name:'Preview import',exact:true})).toBeDisabled();
 const receipts=page.locator('details').filter({has:page.locator('summary').filter({hasText:/^Find Airtel receipts in Gmail/})}).first();await receipts.locator(':scope > summary').click();
 if(info.project.name==='desktop'){await importer.screenshot({style:'header,header *{visibility:hidden!important}',path:'/private/tmp/routino-airtel-import-redesign.png'});await receipts.screenshot({path:'/private/tmp/routino-gmail-receipts-redesign.png'});}
 await importer.getByLabel('Your Airtel number',{exact:true}).fill('9000000001');await importer.getByLabel('Transaction history',{exact:true}).fill('date,number,amount,status,kind\n2026-12-01,9000000001,299,success,plan');
 await importer.getByRole('button',{name:'Preview import',exact:true}).click();await expect(importer.getByRole('button',{name:'Import 1 selected payments',exact:true})).toBeVisible();
 expect(await page.evaluate(key=>localStorage.getItem(key),cacheKey)).toBe(before);
 await page.route('**/api/mail/receipts?**',route=>route.fulfill({json:{account:'synthetic@example.test',receipts:[],nextPageToken:''}}));
 await receipts.getByRole('button',{name:'Search Gmail',exact:true}).click();await expect(receipts.getByRole('status')).toContainText('0 possible receipts found');
 expect(await page.evaluate(key=>localStorage.getItem(key),cacheKey)).toBe(before);
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});
