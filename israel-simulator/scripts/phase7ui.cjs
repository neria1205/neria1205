const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w}px ${n}: no overflow`)
const shot=n=>p.screenshot({path:`test-results/p7-${n}-${w}.png`})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
// toast vs chrome
await p.waitForTimeout(400);const tb=await p.locator('[aria-live=assertive] > *').first().boundingBox().catch(()=>null);const cb=await p.getByTestId('top-chrome').boundingBox()
ok(!tb||tb.y>=cb.y+cb.height-2,`${w}: toast below top chrome`);await shot('toast')
await p.goto(U+'#/m-field');await p.waitForTimeout(900);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
ok(await p.getByTestId('field-left').count()===0,`${w}: no left badge`)
const hb=await p.getByTestId('back-month').boundingBox(),h1=await p.locator('h1').first().boundingBox();ok(Math.abs(hb.y+hb.height/2-(h1.y+h1.height/2))<14,`${w}: header one row`)
ok((await p.getByTestId('back-month').innerText()).includes('החודש שלי'),`${w}: back label`)
const ord=await p.locator('[data-testid=field-page] > [data-testid^=field-]').evaluateAll(a=>a.map(e=>e.dataset.testid));ok(ord[0]==='field-tour-card',`${w}: tour card first (${ord.slice(0,6)})`)
for(const id of ['field-demo','field-ngo','field-houseMeeting','field-petition','field-digital'])ok(await p.getByTestId(id).count()===1,`${w}: ${id}`)
await ovf('field');await shot('field')
await p.getByTestId('ftab-money').click();await p.waitForTimeout(200);ok(await p.getByTestId('bg-flagship-bar').count()===1&&await p.getByTestId('bg-flagship').count()===0,`${w}: flagship collapsed`)
for(const id of ['field-fundraiser','field-crowdfund','field-conference','field-policyForum'])ok(await p.getByTestId(id).count()===1,`${w}: ${id}`)
await ovf('money');await shot('money');await p.getByTestId('bg-flagship-bar').click();ok(await p.getByTestId('bg-flagship').count()===1,`${w}: flagship expands`)
await p.getByTestId('ftab-out').click();await p.waitForTimeout(200);ok(await p.getByTestId('mk-out').count()===1&&await p.getByTestId('field-students').count()===1,`${w}: MK out cards`);await ovf('out');await shot('out')
await p.getByTestId('ftab-field').click();await p.getByTestId('tour-open').click();await p.waitForTimeout(500)
ok((await p.getByTestId('back-month').innerText()).includes('שטח ופעילות ציבורית'),`${w}: tour back label`);await shot('tour');await p.getByTestId('back-month').click();await p.waitForTimeout(300)
ok(await p.getByTestId('field-page').count()===1,`${w}: back to field`)
// hub
await p.goto(U+'#/m-public');await p.waitForTimeout(600);ok(await p.getByTestId('tour-open').count()===0,`${w}: no tour tile`)
ok(await p.locator('[data-testid=pub-grid] > button').count()===4,`${w}: 4 tiles`)
await p.getByTestId('pub-brief').click();await p.waitForTimeout(400);ok(await p.getByTestId('brief-sheet').count()===1,`${w}: brief sheet`);ok(await p.getByTestId('brief-go').isDisabled(),`${w}: brief needs outlet`)
await p.getByTestId('brief-pressure').click();await p.locator('[data-testid^=brief-o-]').first().click();await shot('brief');await ovf('brief')
await p.getByTestId('brief-go').click();await p.waitForTimeout(400);ok(await p.getByTestId('brief-sheet').count()===0,`${w}: brief done`)
ok(errs.length===0,`${w} console errors ${errs.slice(0,2)}`);await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS')})()
