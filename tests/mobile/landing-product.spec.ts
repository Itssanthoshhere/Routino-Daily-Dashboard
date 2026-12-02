import {expect,test} from '@playwright/test';
test('public landing reflects implemented features and keeps demos and searchable history',async({page})=>{
 const apiCalls:string[]=[];
 await page.route('**/*',route=>{const req=route.request(),url=new URL(req.url());if(url.origin!=='http://127.0.0.1:3198')return route.abort();if(url.pathname.startsWith('/api/')){apiCalls.push(url.pathname);return route.abort();}return route.continue();});
 await page.goto('/');
 await expect(page.getByRole('heading',{name:'Morning check-in & opportunities',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Follow an application through',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Daily & weekly reviews',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Sync, backup & recovery',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Interactive PG Electricity Estimator',exact:true})).toBeVisible();
 await expect(page.getByRole('heading',{name:'Live Ambient Sound Synthesizer',exact:true})).toBeVisible();
 await page.getByRole('button',{name:/What’s new/}).click();const dialog=page.getByRole('dialog');await expect(dialog).toBeVisible();
 await dialog.getByRole('searchbox',{name:'Search the timeline',exact:true}).fill('portable document');await expect(dialog.locator('mark').first()).toBeVisible();
 await dialog.getByRole('button',{name:'Close What’s new',exact:true}).click();expect(apiCalls).toEqual([]);
 // Match the shared layout suite: allow one CSS pixel for WebKit rounding,
 // while still rejecting real horizontal overflow.
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(1);
});
