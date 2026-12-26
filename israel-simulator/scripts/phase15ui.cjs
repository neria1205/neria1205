const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const T=`${w}`;const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${T} ${n}: no overflow`)
const shot=n=>p.screenshot({path:`test-results/p15-${n}-${w}.png`})
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/m-field');await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
await p.locator('nav[aria-label="ניווט מהיר"] button').last().click();await p.waitForTimeout(500)
ok(await p.getByTestId('more-page').count()===1,`${T} עוד opens the menu page`)
const txt=(await p.getByTestId('more-page').innerText()).replace('עריכת מפלגות, פוליטיקאים, עלילות, חקיקה וכלכלה','')
for(const bad of ['פוליטיקאים','פוליטיקה ועלילות','חקיקה וועדות','כלכלה וביטחון'])ok(!txt.includes(bad),`${T} more: no "${bad}"`)
for(const id of ['more-government','more-knesset','more-party','more-parties','more-state','more-saves','more-settings','arch-toggle'])ok(await p.getByTestId(id).count()===1,`${T} more: ${id}`)
ok(txt.includes('13 סיעות')||/\d+ סיעות/.test(txt),`${T} more: parties subtitle`)
await ovf('more');await shot('more')
// settings: no world editors
await p.getByTestId('more-settings').click();await p.waitForTimeout(400);ok(await p.locator('input[type=range]').count()===0,`${T} settings: no sliders`);await ovf('settings')
// deep links to editors fall back to the menu
for(const r of ['politicians','politics','legislation','nation','storylines']){await p.goto(U+'#/'+r);await p.waitForTimeout(400);ok(await p.getByTestId('more-page').count()===1,`${T} career deep link #/${r} lands on עוד`)}
// state of the nation
await p.goto(U+'#/more');await p.getByTestId('more-state').click();await p.waitForTimeout(500)
ok(await p.locator('h1').count()===1&&(await p.locator('h1').innerText()).includes('מצב המדינה'),`${T} state: one header`)
ok(await p.getByTestId('state-tabs').locator('button').count()===4,`${T} state: 4 tabs`)
ok(await p.getByTestId('core-tile').count()===4,`${T} state: 4 core tiles`)
ok(await p.getByTestId('econ-sum').count()===1&&await p.getByTestId('sec-sum').count()===1,`${T} state: econ + security cards`)
const ro=async n=>ok(await p.locator('[data-testid=state-page] input,[data-testid=state-page] textarea,[data-testid=state-page] select').count()===0,`${T} state ${n}: no inputs`)
await ro('over');await ovf('state');await shot('state')
for(const t of ['econ','sec','soc']){await p.getByTestId('stab-'+t).click();await p.waitForTimeout(250);await ro(t);await ovf('state-'+t)}
await shot('state-soc')
// clearance above the floating end-month bar
await p.evaluate(()=>{window.scrollTo(0,99999);document.getElementById('main').scrollTo(0,99999)});await p.waitForTimeout(300)
const last=await p.getByTestId('state-page').evaluate(e=>e.lastElementChild.getBoundingClientRect().bottom);const bar=await p.evaluate(()=>{const e=[...document.querySelectorAll('button')].find(x=>x.textContent&&x.textContent.includes('סיום החודש'));return e?e.getBoundingClientRect().top:9999})
ok(last<=bar+1,`${T} state: content clears the end-month bar (${Math.round(last)} <= ${Math.round(bar)})`)
await p.getByTestId('state-back').click();await p.waitForTimeout(300);ok(await p.getByTestId('more-page').count()===1,`${T} state: back returns to עוד`)
// architect hub
await p.getByTestId('arch-toggle').click();await p.waitForTimeout(800)
ok(await p.getByTestId('arch-hub').count()===1&&await p.locator('[data-testid^=arch-mod-]').count()===6,`${T} architect: hub with 6 modules`)
await ovf('arch-hub');await shot('arch')
for(const id of ['nation','politicians','politics','legislation','parties','government']){await p.goto(U+'#/architect');await p.waitForTimeout(300);await p.getByTestId('arch-mod-'+id).click();await p.waitForTimeout(350);ok(await p.getByTestId('more-page').count()===0&&await p.locator('h1,h2,h3').count()>0,`${T} architect: ${id} opens`)}
ok(errs.length===0,`${T} no page errors ${errs.join('|')}`)
await ctx.close()}
await b.close();console.log(fails?`FAILS ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
