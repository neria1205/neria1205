const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)))
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/nation');await p.getByRole('tab',{name:'בוחרים'}).click().catch(()=>p.getByText('בוחרים',{exact:true}).first().click())
await p.waitForSelector('[data-testid=segments]');await p.getByTestId('segment').first().locator('summary').click()
await p.getByTestId('segments').scrollIntoViewIfNeeded();await p.screenshot({path:'test-results/segments.png'})
console.log('segments',await p.getByTestId('segment').count(),'overflow',await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1),'errs',errs.length);await b.close()})()
