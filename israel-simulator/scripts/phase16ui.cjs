const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const T=`${w}`;const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${T} ${n}: no overflow`)
const shot=n=>p.screenshot({path:`test-results/p16-${n}-${w}.png`})
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(300);if(await p.getByTestId('ceremony-skip').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/m-knesset');await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
ok(await p.getByTestId('kn-tabs').locator('button').count()===7,`${T} 7 tabs`)
ok(await p.getByTestId('plenum-tiles').locator('button').count()===4,`${T} plenum: 4 tiles`)
ok(await p.getByTestId('plenum-strip').count()===1,`${T} plenum: status strip`)
await ovf('plenum');await shot('plenum')
// list
await p.getByTestId('kn-tab-list').click();await p.waitForTimeout(400)
ok(await p.getByTestId('kn-tab-list').getAttribute('aria-selected')==='true',`${T} list tab selected`)
const groups=await p.getByTestId('party-group').count();ok(groups>=10,`${T} list: ${groups} party accordions`)
await p.getByTestId('group-head').first().click();await p.waitForTimeout(200)
ok(await p.getByTestId('mk-row').count()>0&&await p.getByTestId('mk-row').count()<=5,`${T} list: first party shows <=5 MKs`)
ok(await p.getByTestId('slot').first().innerText().then(t=>/^#\d+$/.test(t.trim())),`${T} list: #n pill`)
ok(await p.getByText('אימות מאגר').count()===0,`${T} list: no DB validation button`)
await ovf('list');await shot('list')
await p.getByTestId('mk-search').fill('נתניהו');await p.waitForTimeout(300);ok(await p.getByTestId('mk-row').count()>=1,`${T} list: search expands match`)
await p.getByTestId('view-map').click();await p.waitForTimeout(300);ok(await p.getByTestId('seat-map').count()===1,`${T} list: map view`)
// coalition
await p.getByTestId('kn-tab-coalition').click();await p.waitForTimeout(400)
ok(await p.locator('select').count()===0,`${T} coalition: no PM select in career`)
ok(await p.getByTestId('negotiation-card').count()===1&&await p.getByTestId('neg-locked').count()===1,`${T} coalition: negotiation locked for MK`)
ok(await p.getByTestId('maj-metrics').count()===1&&await p.getByTestId('party-card').count()>=5,`${T} coalition: metrics + stacked cards`)
await ovf('coalition');await shot('coalition')
await p.getByTestId('kn-tab-opposition').click();await p.waitForTimeout(400)
ok(await p.getByTestId('opp-bar').count()===1&&await p.getByTestId('opp-card').count()>=3,`${T} opposition: bar + cards`)
await ovf('opposition');await shot('opposition')
// bills
await p.getByTestId('kn-tab-bills').click();await p.waitForTimeout(500)
const bc=await p.getByTestId('bill-card').count();ok(bc>=1,`${T} bills: ${bc} cards`)
if(bc>=2){const vis=await p.getByTestId('bill-card').evaluateAll(es=>es.filter(e=>{const r=e.getBoundingClientRect();return r.top<innerHeight&&r.bottom>0}).length);ok(vis>=2,`${T} bills: >=2 visible (${vis})`)}
ok(await p.getByTestId('bill-toggle').count()>=1,`${T} bills: toggles`)
await ovf('bills');await shot('bills')
// committees
await p.getByTestId('kn-tab-committees').click();await p.waitForTimeout(500)
ok(await p.getByTestId('cm-reg').count()>=3,`${T} committees: populated list (${await p.getByTestId('cm-reg').count()})`)
ok(await p.getByTestId('my-committee-status').count()===1,`${T} committees: status card`)
await ovf('committees');await shot('committees')
// lobby
await p.getByTestId('kn-tab-lobby').click();await p.waitForTimeout(500)
ok(await p.getByTestId('lobby-strip').count()===1&&await p.getByTestId('lobby-counter').count()===1,`${T} lobby: counter`)
await ovf('lobby');await shot('lobby')
// clearance
await p.evaluate(()=>window.scrollTo(0,99999));await p.waitForTimeout(300)
const last=await p.getByTestId('knesset-area').evaluate(e=>e.lastElementChild.getBoundingClientRect().bottom);const bar=await p.evaluate(()=>{const e=[...document.querySelectorAll('button')].find(x=>x.textContent&&x.textContent.includes('סיום החודש'));return e?e.getBoundingClientRect().top:innerHeight});ok(last<=bar+1,`${T} content clears end-month bar (${Math.round(last)} <= ${Math.round(bar)})`)
await p.getByTestId('back-month').click();await p.waitForTimeout(300);ok((await p.evaluate(()=>location.hash)).includes('month'),`${T} back to month`)
// architect: old hub with PM select
await p.goto(U+'#/more');await p.getByTestId('arch-toggle').click();await p.waitForTimeout(800);await p.goto(U+'#/coalition');await p.waitForTimeout(600)
ok(await p.getByTestId('knesset-area').count()===0,`${T} architect keeps the legacy hub`)
ok(errs.length===0,`${T} no page errors ${errs.join('|')}`)
await ctx.close()}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
