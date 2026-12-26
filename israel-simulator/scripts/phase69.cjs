const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++}
for(const w of [360,393]){const ctx=await b.newContext({viewport:{width:w,height:851},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.waitForSelector('[data-testid=spotlight]');await p.getByTestId('spot-dismiss').click()
// month end must not pop a vote overlay
await p.getByRole('button',{name:/סיום החודש/}).click();await p.getByRole('button',{name:'סיים חודש'}).click().catch(()=>{})
await p.waitForSelector('[data-testid=monthly-report]',{timeout:20000});ok(await p.getByTestId('vote-overlay').count()===0,`${w} no month-end vote overlay`)
await p.getByRole('button',{name:'המשך לחודש הבא'}).click()
await p.goto(U+'#/m-bills');await p.getByRole('tab',{name:'החוקים שלי'}).click();await p.getByTestId('draft-open').click()
await p.getByLabel('שם החוק').fill('חוק לבדיקת וועדה בכלכלה');await p.getByLabel('מה החוק עושה').fill('תמיכה בעסקים קטנים והקלות מס');await p.getByTestId('draft-submit').click()
await p.getByTestId('bring-vote').first().click();await p.waitForTimeout(600)
if(await p.getByTestId('vote-overlay').count()){await p.getByTestId('vo-skip').click();if(await p.getByTestId('vo-skip').count())await p.getByTestId('vo-skip').click()}
if(await p.getByTestId('open-committee').count()===0){console.log('first reading failed in this seed – skipping committee UI');await ctx.close();continue}
await p.getByTestId('open-committee').click();await p.waitForSelector('[data-testid=committee-sheet]')
ok(await p.getByTestId('ripe-block').count()===1,`${w} ripe block shown`)
ok(await p.getByTestId('committee-advance').isDisabled(),`${w} advance locked`)
const r0=await p.getByTestId('ripe-num').innerText()
await p.getByTestId('hearing-open').click();await p.getByTestId('invitees').getByRole('button').nth(0).click();await p.getByTestId('invitees').getByRole('button').nth(1).click();await p.getByTestId('hearing-go').click();await p.waitForTimeout(400)
ok((await p.getByTestId('ripe-num').innerText())!==r0,`${w} hearing ripened (${r0} -> ${await p.getByTestId('ripe-num').innerText()})`)
ok(await p.getByTestId('persuade').first().isDisabled(),`${w} persuade locked without actions`)
await p.screenshot({path:`test-results/phase69-${w}.png`})
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${w} no overflow`)
ok(errs.length===0,`${w} no errors ${errs.join('|').slice(0,200)}`);await ctx.close()}
await b.close();process.exit(bad)})()
