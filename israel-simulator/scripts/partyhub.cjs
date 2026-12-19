const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)))
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/m-party');await p.waitForSelector('[data-testid=org-tab]');await p.waitForTimeout(400)
console.log('cards',await p.getByTestId('org-card').count());await p.screenshot({path:'test-results/partyhub.png'})
const before=await p.getByTestId('capital').innerText();const btn=p.getByTestId('org-card').first().locator('button:not([disabled])');if(await btn.count()){await btn.first().click();await p.waitForTimeout(500);console.log('capital',before,'->',await p.getByTestId('capital').innerText(),'level',await p.getByTestId('org-card').first().getAttribute('data-level'))}
for(const t of ['camp','voice']){await p.getByTestId('ptab-'+t).click();await p.waitForTimeout(300)}
console.log('actions visible',await p.locator('#career-moves').count());
console.log('overflow',await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1),'errs',errs.length);await b.close()})()
