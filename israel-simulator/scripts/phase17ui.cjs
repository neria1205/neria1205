const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const T=`${w}`;const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${T} ${n}: no overflow`)
const shot=n=>p.screenshot({path:`test-results/p17-${n}-${w}.png`})
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(300);if(await p.getByTestId('ceremony-skip').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/more');await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
await p.getByTestId('arch-toggle').click();await p.waitForTimeout(900)
// shell
ok(await p.getByTestId('arch-topbar').count()===1,`${T} one top bar`)
const bh=await p.getByTestId('arch-topbar').evaluate(e=>e.getBoundingClientRect().height);ok(bh<=60,`${T} top bar compact (${Math.round(bh)}px)`)
ok(await p.locator('.architect-banner').count()===0,`${T} old banner gone`)
ok(await p.getByTestId('arch-tabs').locator('button').count()===11,`${T} 11 module tabs`)
ok(await p.locator('nav[aria-label="ניווט מהיר"] button').count()===5,`${T} 5-item bottom nav`)
await p.goto(U+'#/architect');await p.waitForTimeout(600)
ok(await p.locator('[data-testid^=arch-mod-]').count()===6,`${T} hub: 6 tiles`)
ok(await p.getByTestId('arch-commands-card').count()===1,`${T} hub: commands card`)
await ovf('hub');await shot('hub')
// every tab reachable in one tap
for(const t of ['economy','security','politicians','politics','legislation','parties','government','elections','knesset','commands','architect']){await p.getByTestId('arch-tab-'+t).click();await p.waitForTimeout(450);ok((await p.evaluate(()=>location.hash)).includes(t),`${T} tab ${t} -> route`);await ovf('tab '+t)}
// economy editor + pending bar
await p.getByTestId('arch-tab-economy').click();await p.waitForTimeout(500);ok(await p.getByTestId('arch-metrics').count()===1,`${T} economy: editor cards`)
await p.getByLabel('הוסף צמיחה שנתית').click();await p.getByTestId('metrics-apply').click();await p.waitForTimeout(500)
ok(await p.getByTestId('arch-pending').count()===1,`${T} pending bar appears`);await shot('economy')
const pb=await p.getByTestId('arch-pending').evaluate(e=>e.getBoundingClientRect().bottom);const nb=await p.locator('nav[aria-label="ניווט מהיר"]').evaluate(e=>e.getBoundingClientRect().top);ok(pb<=nb+1,`${T} pending bar above nav`)
await p.getByTestId('pending-undo').click();await p.waitForTimeout(300);ok(await p.getByTestId('arch-pending').count()===1&&await p.getByTestId('pending-redo').isEnabled(),`${T} undo works (redo enabled)`)
// politicians sheet + satire
await p.getByTestId('arch-tab-politicians').click();await p.waitForTimeout(500);await p.locator('ul li button').first().click();await p.waitForTimeout(400)
ok(await p.getByTestId('arch-sheet').count()===1,`${T} politicians: sheet opens`)
const real=await p.getByTestId('satire-banner').count();console.log('  satire banner present:',real);await shot('politician')
await p.keyboard.press('Escape');await p.waitForTimeout(200)
// storylines chips
await p.getByTestId('arch-tab-politics').click();await p.waitForTimeout(400);await p.goto(U+'#/storylines');await p.waitForTimeout(500)
ok(await p.getByTestId('quick-inject').locator('button').count()===3,`${T} storylines: 3 quick chips`);await shot('storylines')
await p.getByTestId('quick-inject').locator('button').first().click();await p.waitForTimeout(500);ok(await p.getByTestId('quick-inject').count()===0,`${T} storylines: chip injects an event`)
// legislation
await p.getByTestId('arch-tab-legislation').click();await p.waitForTimeout(500)
const nb2=await p.getByTestId('arch-bill').count();ok(nb2>=1,`${T} legislation: ${nb2} bills`)
ok(await p.getByTestId('arch-bill-actions').first().locator('button').count()===4,`${T} legislation: single-row 4 actions`)
const ys=await p.getByTestId('arch-bill-actions').first().locator('button').evaluateAll(es=>new Set(es.map(e=>Math.round(e.getBoundingClientRect().top))).size);ok(ys===1,`${T} legislation: actions on one row`)
await ovf('legislation');await shot('legislation')
// knesset
await p.getByTestId('arch-tab-knesset').click();await p.waitForTimeout(500)
const kh=await p.evaluate(()=>document.documentElement.scrollHeight);ok(kh<3500,`${T} knesset list compact (${kh}px)`)
ok(await p.getByTestId('party-group').count()>=10&&await p.getByTestId('verify-db').count()===1,`${T} knesset: accordion + verify button`);await shot('knesset')
await p.getByTestId('ak-coalition').click();await p.waitForTimeout(500)
ok(await p.getByTestId('arch-pm-card').count()===1&&await p.getByTestId('negotiation-card').count()===0,`${T} coalition: PM select (architect only)`)
await p.getByTestId('party-edit').first().click();await p.waitForTimeout(300);ok(await p.getByTestId('arch-sheet').count()===1&&await p.getByTestId('edit-card').count()===1,`${T} coalition: party sheet with seat stepper`);await shot('party-sheet')
await p.keyboard.press('Escape')
await ovf('coalition');await p.getByTestId('ak-opposition').click();await p.waitForTimeout(400);ok(await p.getByTestId('opp-card').count()>=3,`${T} opposition cards`)
// government ministries
await p.getByTestId('arch-tab-government').click();await p.waitForTimeout(600)
ok(await p.getByTestId('gov-architect').count()===1,`${T} government: ministry editor`)
await p.getByTestId('gov-architect').locator('button').first().click();await p.waitForTimeout(300);await p.getByTestId('ministry-row').first().click();await p.waitForTimeout(300);ok(await p.getByTestId('ministry-save').count()===1,`${T} government: ministry sheet`);await shot('ministry')
await p.keyboard.press('Escape')
// commands chips
await p.getByTestId('arch-tab-commands').click();await p.waitForTimeout(500);ok(await p.getByTestId('cmd-chips').count()===1,`${T} commands: chips strip`);await ovf('commands')
// return to player
await p.getByTestId('return-player').click();await p.waitForTimeout(600);ok((await p.evaluate(()=>location.hash)).includes('month')&&await p.getByTestId('arch-topbar').count()===0,`${T} return to player`)
ok(errs.length===0,`${T} no page errors ${errs.join('|')}`)
await ctx.close()}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
