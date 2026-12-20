const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
const inter=(a,c)=>!(a.x+a.width<=c.x||c.x+c.width<=a.x||a.y+a.height<=c.y||c.y+c.height<=a.y)
for(const [w,h] of [[360,800],[412,915]]){
for(const mode of ['mk','minister']){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const T=`${w}/${mode}`
const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${T} ${n}: no overflow`)
const shot=n=>p.screenshot({path:`test-results/p13-${mode}-${n}-${w}.png`,fullPage:false})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
if(mode==='mk'){await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3})}
else{await p.getByRole('radio',{name:/לשחק ח"כ אמיתי/}).click();await p.getByTestId('real-mk-search').fill('ליברמן').catch(()=>{});await p.waitForTimeout(300);await p.getByTestId('real-mk-card').first().click()}
await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/m-public');await p.waitForTimeout(800);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(400)
// press tiles: pill never overlaps title
let clean=true;for(const id of ['pub-meet','pub-social','pub-interview','pub-brief']){const t=p.getByTestId(id);const pill=await t.locator('span.rounded-full').first().boundingBox();const title=await t.locator('b').first().boundingBox();if(inter(pill,title))clean=false}
ok(clean,`${T} press tiles: badges don't overlap titles`);await ovf('press');if(mode==='mk')await shot('press')
await p.goto(U+'#/government');await p.waitForTimeout(800)
ok(await p.locator('h1').count()===1,`${T} hub: one header`);ok(await p.getByTestId('metrics').locator('b').count()===5,`${T} hub: 5 metrics`)
ok((await p.getByTestId('tile-foreign').innerText()).includes('18 מדינות'),`${T} hub: foreign tile shows 18 countries`)
ok((await p.getByTestId('tile-brew').innerText()).includes('סיפורים פעילים'),`${T} hub: brew tile`)
const tiles=await p.getByTestId('gov-tiles').locator('button').count()
if(mode==='mk'){
ok((await p.getByTestId('role-row').innerText()).includes('ללא תיק')&&await p.getByTestId('how-portfolio').count()===1,`${T} hub: MK role banner + hint`)
ok(await p.getByTestId('locked-section').locator('button').count()===3,`${T} hub: 3 locked tiles in their own section`);ok(tiles===5,`${T} hub: 5 active tiles (${tiles})`)
// no orphan: all rows full
const bx=await p.getByTestId('gov-tiles').locator('button').evaluateAll(a=>a.map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.width)]}));const ys=[...new Set(bx.map(x=>x[1]))];ok(ys.every(y=>{const row=bx.filter(x=>x[1]===y);return row.length===2||row[0][2]>w*0.7}),`${T} hub: no orphan tile`)
}else{ok(await p.getByTestId('locked-section').count()===0,`${T} hub: no locked section for a minister`);ok(/שר|ראש/.test(await p.getByTestId('role-row').innerText()),`${T} hub: role badge`);ok(await p.getByTestId('tile-desk').locator('svg.lucide-lock').count()===0,`${T} hub: desk unlocked`)}
await ovf('hub');await shot('hub')
const back=async()=>{await p.getByTestId('gov-back').click();await p.waitForTimeout(300)}
const heads=async n=>ok(await p.locator('h1').count()===1&&(await p.getByTestId('gov-back').boundingBox()).height>=43&&(await p.getByTestId('gov-head').boundingBox()).height<=60,`${T} ${n}: one compact header`)
// desk
await p.getByTestId('tile-desk').click();await p.waitForTimeout(300);await heads('desk')
if(mode==='mk'){ok(await p.getByTestId('locked-card').count()===1&&/מתוך 55/.test(await p.getByTestId('camp-power').innerText()),`${T} desk: locked card with camp progress`);ok(await p.getByTestId('to-camp').count()===1&&await p.getByTestId('to-cabinet').count()===1,`${T} desk: 2 CTAs`)}
else{ok(await p.getByTestId('desk-banner').count()===1,`${T} desk: ministry banner`);ok(await p.getByTestId('dilemma').count()>=1,`${T} desk: dilemma on the desk`);ok((await p.getByTestId('dilemma').first().innerText()).includes('דחוף'),`${T} desk: urgent dilemma tag`)}
await ovf('desk');await shot('desk')
if(mode==='mk'){await p.getByTestId('to-camp').click();await p.waitForTimeout(700);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();ok(await p.getByTestId('ptab-camp').getAttribute('aria-selected')==='true',`${T} desk: "לחזק מחנה" opens the camp tab`);await p.goto(U+'#/government');await p.waitForTimeout(600)}
else{await back()}
if(mode==='mk')await p.getByTestId('tile-desk').click().catch(()=>{})
if(mode==='mk'){await p.waitForTimeout(200);if(await p.getByTestId('gov-back').count())await back()}
// custom
await p.getByTestId('tile-custom').click();await p.waitForTimeout(300);await heads('custom')
if(mode==='mk')ok(await p.getByTestId('locked-card').count()===1,`${T} custom: locked card`)
else{ok(await p.getByTestId('custom-templates').count()>=1,`${T} custom: templates`);await p.getByTestId('custom-templates').first().locator('button').first().click();ok(await p.getByTestId('custom-preview').count()===1,`${T} custom: live preview`)}
await ovf('custom');await shot('custom');await back()
// actions
await p.getByTestId('tile-actions').click();await p.waitForTimeout(300);await heads('actions')
if(mode==='mk')ok(await p.getByTestId('locked-card').count()===1,`${T} actions: locked card`);else ok(await p.getByTestId('dom-act').count()>=1,`${T} actions: domain actions`)
await ovf('actions');await shot('actions');await back()
if(mode==='minister'){await p.getByTestId('tile-partners').scrollIntoViewIfNeeded()}
// partners
await p.getByTestId('tile-partners').click();await p.waitForTimeout(300);await heads('partners')
ok(await p.getByTestId('partners-summary').count()===1&&await p.getByTestId('funds').count()===6,`${T} partners: summary + 6 labeled buttons`);ok((await p.getByTestId('funds').first().innerText()).includes('כספים'),`${T} partners: button has a text label`)
await ovf('partners');await shot('partners');await back()
// foreign
await p.getByTestId('tile-foreign').click();await p.waitForTimeout(300);await heads('foreign')
ok(await p.getByTestId('country-row').count()===18,`${T} foreign: 18 country rows`);const rh=await p.getByTestId('country-row').first().boundingBox();ok(rh.height<=72,`${T} foreign: compact rows (${Math.round(rh.height)}px)`)
const ch=await p.getByTestId('foreign-regions').innerText();ok(/\(18\)/.test(ch)&&/\(8\)/.test(ch)&&/\(7\)/.test(ch)&&/\(3\)/.test(ch),`${T} foreign: region counts 18/8/7/3`)
ok(await p.getByTestId('country-IR').count()===1,`${T} foreign: Iran listed`);ok((await p.getByTestId('country-row').last().innerText()).includes('IR'),`${T} foreign: lowest (IR) last`)
ok(await p.getByTestId('visit').first().isDisabled(),`${T} foreign: visit disabled for ${mode==='mk'?'MK':'a non-foreign minister'}`)
ok((await p.getByTestId('visit').last().innerText()).includes('אין יחסים'),`${T} foreign: Iran visit = "אין יחסים"`)
await p.getByTestId('brief-toggle').click();ok(await p.getByTestId('foreign-posture').count()===1,`${T} foreign: briefing accordion`);await p.getByTestId('brief-toggle').click()
await p.getByTestId('freg-me').click();ok(await p.getByTestId('country-row').count()===7,`${T} foreign: filter המזרח התיכון = 7`);await p.getByTestId('freg-all').click()
await p.getByTestId('foreign-search').fill('ספרד');ok(await p.getByTestId('country-row').count()===1,`${T} foreign: search`);await p.getByTestId('foreign-search').fill('')
await ovf('foreign');await shot('foreign')
await p.getByTestId('country-US').click();await p.waitForTimeout(350);ok(await p.getByTestId('country-sheet').count()===1&&await p.getByTestId('country-impact').count()===1,`${T} foreign: bottom sheet`);await shot('foreign-sheet')
await p.keyboard.press('Escape');await p.waitForTimeout(250);if(await p.getByTestId('country-sheet').count())await p.mouse.click(w/2,40)
await p.waitForTimeout(250);await back()
// cabinet
await p.getByTestId('tile-cabinet').click();await p.waitForTimeout(300);await heads('cabinet')
ok(await p.getByTestId('min-card').count()===24,`${T} cabinet: 24 ministries`);ok(await p.getByTestId('institutions').count()===0,`${T} cabinet: institutions collapsed`)
const mh=await p.getByTestId('min-card').first().boundingBox();ok(mh.height<=84,`${T} cabinet: compact row (${Math.round(mh.height)}px)`)
await p.getByTestId('min-toggle').first().click();ok(await p.getByTestId('min-detail').count()===1,`${T} cabinet: row expands`);await p.getByTestId('min-toggle').first().click()
await p.getByTestId('inst-bar-toggle').click();ok(await p.getByTestId('institutions').count()===1,`${T} cabinet: institutions expand`);await p.getByTestId('inst-bar-toggle').click()
await p.getByTestId('gov-search').fill('ביטחון');ok(await p.getByTestId('min-card').count()>=1&&await p.getByTestId('min-card').count()<24,`${T} cabinet: search`);await p.getByTestId('gov-search').fill('')
const pageH=await p.evaluate(()=>document.documentElement.scrollHeight);ok(pageH<24*84+700,`${T} cabinet: page height ${pageH}px`)
await ovf('cabinet');await shot('cabinet');await back()
// brew
await p.getByTestId('tile-brew').click();await p.waitForTimeout(300);await heads('brew')
ok(await p.getByTestId('brew-item').count()>=1&&await p.getByTestId('brew-act').first().isVisible(),`${T} brew: cards + 44px action`);const bb=await p.getByTestId('brew-act').first().boundingBox();ok(bb.height>=44,`${T} brew: button height ${Math.round(bb.height)}`)
await p.getByTestId('brew-crisis').click();const nc=await p.getByTestId('brew-item').count();await p.getByTestId('brew-chance').click();const nh=await p.getByTestId('brew-item').count();await p.getByTestId('brew-all').click();ok(nc+nh===await p.getByTestId('brew-item').count(),`${T} brew: filters add up (${nc}+${nh})`)
await ovf('brew');await shot('brew')
ok(errs.length===0,`${T} no page errors ${errs.join('|')}`)
await ctx.close()}}
await b.close();console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0)})()
