const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)))
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
for(const r of ['economy','security']){await p.goto(U+'#/'+r);await p.waitForTimeout(600);console.log(r,'readonly note',await p.getByTestId('readonly-note').count())}
await p.goto(U+'#/commands');await p.waitForTimeout(600);console.log('url',p.url(),(await p.locator('main').innerText()).slice(0,120).replace(/\n/g,' '));console.log('commands locked',await p.getByTestId('commands-locked').count(),'errs',errs.length);await b.close()})()
