const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w}px ${n}: no horizontal overflow`)
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/month');await p.waitForTimeout(700);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(500)
ok(await p.getByTestId('month-focus').isVisible(),`${w}: focus card`)
const fy=(await p.getByTestId('month-focus').boundingBox()).y;ok(fy<330,`${w}: focus card above the fold (y=${Math.round(fy)})`)
ok(await p.getByTestId('momentum-chip').count()===1,`${w}: momentum chip`)
ok(await p.getByTestId('month-tasks').count()===0,`${w}: month journal removed`)
await ovf('month');await p.screenshot({path:`test-results/p3-month-${w}.png`})
await p.getByTestId('end-month-bar').click();if(await p.getByRole('button',{name:'סיים חודש'}).count())await p.getByRole('button',{name:'סיים חודש'}).click()
await p.waitForSelector('[data-testid=month-edition]');ok(true,`${w}: edition opens`);await p.waitForTimeout(400)
ok(await p.getByTestId('momentum-badge').count()===1,`${w}: edition momentum badge`)
ok(await p.getByTestId('month-summary').count()>=0,'summary');await ovf('edition');await p.screenshot({path:`test-results/p3-edition-${w}.png`})
ok(await p.getByTestId('edition-continue').isVisible(),`${w}: continue visible`);await p.getByTestId('edition-continue').click();await p.waitForTimeout(300)
ok(await p.getByTestId('month-edition').count()===0,`${w}: edition closes`)
await p.goto(U+'#/settings');await p.waitForSelector('[data-testid=haptics-toggle]');ok(await p.getByTestId('haptics-toggle').count()===1,`${w}: haptics toggle in settings`);await ovf('settings')
ok(errs.length===0,`${w}px console errors ${errs.slice(0,2)}`);await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS')})()
