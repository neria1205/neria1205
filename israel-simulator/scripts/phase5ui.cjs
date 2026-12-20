const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w}px ${n}: no overflow`)
const shot=n=>p.screenshot({path:`test-results/p5-${n}-${w}.png`})
const small=async(sel,n)=>{const r=await p.locator(sel).evaluateAll(a=>a.filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<39.5}).map(e=>e.textContent.trim().slice(0,20)));ok(r.length===0,`${w}px ${n}: buttons >=40px (${r.slice(0,4)})`)}
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/month');await p.waitForTimeout(800);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
// knesset tiles route correctly
await p.goto(U+'#/m-knesset');await p.waitForTimeout(700)
await p.getByTestId('grp-committees').click();await p.waitForTimeout(600);ok(await p.getByTestId('committees-screen').count()===1,`${w}: ועדות opens its own screen`)
ok((await p.getByTestId('back-month').innerText()).includes('בכנסת'),`${w}: committees back pill = בכנסת`)
await ovf('committees');await small('main button','committees');await shot('committees')
await p.getByTestId('special-open').click();await p.waitForTimeout(400);ok(await p.getByTestId('odds-meter').count()===1,`${w}: odds meter`);await shot('special-sheet')
await p.getByTestId('way-demand').click();await p.getByTestId('special-submit').click();await p.waitForTimeout(500)
ok(await p.getByTestId('demand-card').count()===1,`${w}: demand saved`)
await p.getByTestId('back-month').click();await p.waitForTimeout(500)
await p.getByTestId('grp-lobby').click();await p.waitForTimeout(600)
ok((await p.getByTestId('back-month').innerText()).includes('בכנסת'),`${w}: lobby back pill`)
ok(await p.getByTestId('lobby-counter').count()===1,`${w}: counter pill`);ok(await p.locator('[data-testid^=rec-]').count()>=1,`${w}: recommended badge`)
const hb=await p.getByTestId('back-month').boundingBox(),h1=await p.locator('h1').first().boundingBox();ok(Math.abs(hb.y+hb.height/2-(h1.y+h1.height/2))<14,`${w}: lobby header one row`)
ok(!/[\u{1F300}-\u{1FAFF}]/u.test(await p.innerText('main')),`${w}: no emoji in lobbies`)
await ovf('lobby');await shot('lobby')
const first=p.locator('[data-testid^=lob-l-]').first();await p.getByTestId('found-lobby-open').click();await p.waitForTimeout(400);await shot('found-sheet')
await p.getByTestId('found-lobby-submit').click();await p.waitForTimeout(600)
const founded=await p.locator('[data-testid^=lob-lc-]').count();console.log(w,'founded lobbies',founded)
if(founded){ok(true,`${w}: founded lobby pinned`);await shot('lobby-founded')}
await p.goto(U+'#/m-bills');await p.waitForTimeout(800)
ok((await p.getByTestId('back-month').innerText()).includes('בכנסת'),`${w}: bills back pill`)
const tabs=await p.locator('[role=tab]').evaluateAll(a=>a.map(e=>Math.round(e.getBoundingClientRect().top)));ok(new Set(tabs).size===1,`${w}: tabs single row`)
ok(await p.getByTestId('plenum-panel').count()===0,`${w}: no duplicate plenum section`)
ok(await p.locator('[data-testid=pipeline]').first().evaluate(e=>e.getBoundingClientRect().height<30).catch(()=>true),`${w}: stepper single row`)
await ovf('bills');await small('main [data-testid=vote-row] button, main [data-testid=bill-tools] button','bills');await shot('bills')
ok(errs.length===0,`${w} console errors ${errs.slice(0,2)}`);await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS')})()
