const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
for(const mode of ['mk','chair','arch']){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const T=`${w}/${mode}`
const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${T} ${n}: no overflow`)
const shot=n=>p.screenshot({path:`test-results/p14-${mode}-${n}-${w}.png`,fullPage:false})
await p.goto(U+'#/home')
if(mode==='arch'){await p.getByTestId('start-sandbox').click();await p.waitForTimeout(800)}
else{await p.getByTestId('start-career').click()
if(mode==='mk'){await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3})}
else{await p.getByRole('radio',{name:/לשחק ח"כ אמיתי/}).click();await p.getByTestId('real-mk-search').fill('נתניהו').catch(()=>{});await p.waitForTimeout(300);await p.getByTestId('real-mk-card').first().click()}
await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/m-party');await p.waitForTimeout(800);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()}
// directory
await p.goto(U+'#/parties');await p.waitForTimeout(700)
ok(await p.locator('h1').count()===1,`${T} dir: one header`)
const tools=await p.getByTestId('arch-tools').count()
ok(mode==='arch'?tools===1:tools===0,`${T} dir: edit tools ${mode==='arch'?'shown':'hidden'}`)
ok(mode==='arch'||await p.getByTestId('arch-delete').count()===0,`${T} dir: no delete in career`)
await p.getByTestId('dtab-mks').click().catch(()=>{});await p.waitForTimeout(200)
ok(await p.getByTestId('mk-search').count()===1,`${T} dir: MK search`)
await p.getByTestId('mk-row').first().click();await p.waitForTimeout(400)
if(mode!=='arch')ok(await p.getByTestId('mk-readonly').count()===1,`${T} dir: MK sheet read-only`)
await p.keyboard.press('Escape');await p.goto(U+'#/parties');await p.waitForTimeout(300)
await ovf('dir');await shot('dir')
if(mode==='arch'){await ctx.close();continue}
// bureau
await p.goto(U+'#/m-bureau');await p.waitForTimeout(600)
if(mode==='mk'){ok(await p.getByTestId('bureau-locked').count()===1,`${T} bureau: locked "הדרך ללשכה"`);ok(await p.getByTestId('power-box').count()===1&&await p.getByTestId('law-callout').count()===1,`${T} bureau: power + §59 callout`);await ovf('bureau');await shot('bureau')}
else{
ok(await p.getByTestId('bureau').count()===1,`${T} bureau: unlocked`)
ok(await p.getByTestId('bureau-tabs').locator('button').count()===4,`${T} bureau: 4 tabs`)
await ovf('bureau');await shot('bureau')
await p.getByTestId('btab-lead').click();await p.waitForTimeout(200)
const ap=p.getByTestId('appoint-deputy');if(await ap.count()){const bb=await ap.boundingBox();ok(bb.height>=43,`${T} lead: appoint button ≥44px`)}
await p.getByTestId('btab-wings').click();await p.waitForTimeout(200)
const cb=await p.getByTestId('wing-create').boundingBox();ok(cb.height<=60&&cb.width>60,`${T} wings: create button single-line (${Math.round(cb.width)}x${Math.round(cb.height)})`)
ok(await p.getByTestId('wing-templates').locator('button').count()===3,`${T} wings: 3 templates`)
await p.getByTestId('wing-templates').locator('button').first().click();await p.waitForTimeout(300)
ok(await p.getByTestId('wing').count()===1,`${T} wings: template creates a wing`);await ovf('wings');await shot('wings')
await p.getByTestId('btab-strat').click();await p.waitForTimeout(200)
ok(await p.getByTestId('strat-chip').count()>=10,`${T} strategy: template chips`);await p.getByTestId('strat-chip').first().click();await p.waitForTimeout(200)
ok(await p.getByTestId('strat-chip').first().getAttribute('aria-pressed')==='true',`${T} strategy: chip applies`);await ovf('strategy');await shot('strategy')}
// split
await p.goto(U+'#/m-split');await p.waitForTimeout(600)
ok(await p.locator('h1').count()===1,`${T} split: one header`)
ok(await p.getByTestId('threshold').count()===1&&await p.getByTestId('impact').count()===1,`${T} split: threshold + impact`)
await ovf('split');await shot('split')
await p.getByTestId('stab-merge').click();await p.waitForTimeout(200)
ok(await p.getByTestId('merge-locked').count()===1,`${T} merge: architect-only note`);await ovf('merge')
ok(errs.length===0,`${T} no page errors ${errs.join('|')}`)
await ctx.close()}}
await b.close();console.log(fails?`FAILS ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
