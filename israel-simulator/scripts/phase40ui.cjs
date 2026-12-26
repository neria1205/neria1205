const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage()
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(800)
 await p.evaluate(()=>{location.hash='#/home'});await p.waitForSelector('[data-testid=continue-card]',{timeout:8000})
 const bb=await p.getByTestId('delete-career').boundingBox();ok(bb.width>=44&&bb.height>=44,`${w} trash button is a 44px target`)
 ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} no overflow`)
 await p.screenshot({path:`test-results/p40-home-${w}.png`})
 await p.getByTestId('delete-career').click();await p.waitForTimeout(300)
 await p.getByRole('button',{name:'ביטול'}).click();await p.waitForTimeout(200);ok(await p.getByTestId('continue-card').count()===1,`${w} cancel keeps the career`)
 await p.getByTestId('delete-career').click();await p.waitForTimeout(300);await p.getByRole('button',{name:'מחיקה'}).first().click();await p.waitForTimeout(800)
 ok(await p.getByTestId('continue-card').count()===0,`${w} career deleted: the continue card is gone`)
 await ctx.close()}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
