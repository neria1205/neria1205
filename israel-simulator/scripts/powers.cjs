const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)))
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
for(const r of ['economy','security','legislation']){await p.goto(U+'#/'+r);await p.waitForTimeout(700);if(r==='legislation'){const t=p.getByText('ועדות',{exact:false}).first();await t.click().catch(()=>{})}
 console.log(r,'notes',await p.getByTestId('power-note').count(),'enabledPolicyBtns',await p.locator('button:has-text("יישום"):not([disabled])').count(),'chairBtn',await p.getByText('החלפת יו"ר').count())}
console.log('errs',errs.length);await b.close()})()
