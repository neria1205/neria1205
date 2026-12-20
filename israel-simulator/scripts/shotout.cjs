const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const p=await ctx.newPage()
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/m-outside');await p.waitForTimeout(900);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(800)
const H=await p.evaluate(()=>document.documentElement.scrollHeight);console.log('H',H)
await p.screenshot({path:'test-results/ot-main-1.png'});let i=2;for(let y=800;y<H-100&&i<5;y+=800){await p.evaluate(v=>scrollTo(0,v),y);await p.waitForTimeout(400);await p.screenshot({path:`test-results/ot-main-${i++}.png`})}
console.log('cats',await p.locator('[data-testid^=crm-cat-]').evaluateAll(a=>a.map(e=>e.dataset.testid)))
for(const c of ['mayor','journalist','donor','influencer','chair','business']){await p.evaluate(()=>scrollTo(0,0));const t=p.getByTestId('crm-cat-'+c);if(await t.count()){await t.scrollIntoViewIfNeeded();await t.click();await p.waitForTimeout(400);await p.locator('[data-testid=crm]').scrollIntoViewIfNeeded();await p.screenshot({path:`test-results/ot-${c}.png`})}}
await b.close()})()
