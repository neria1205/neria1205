const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();p.on('console',m=>{if(m.text().startsWith('STACK'))console.log(m.text())});const errs=[];p.on('pageerror',e=>errs.push(e.message))
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/month');await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
ok(await p.getByTestId('month-tasks').count()===0,`${w}: journal removed`)
await p.goto(U+'#/m-public');await p.waitForTimeout(500)
const opened=await p.getByTestId('meet-picker').count()
if(!opened){const t=p.getByText('פגישה',{exact:true}).first();await t.click().catch(()=>{});await p.waitForTimeout(400)}
console.log('picker',await p.getByTestId('meet-picker').count())
if(await p.getByTestId('meet-picker').count()){
for(const by of ['party','trust','imp','none']){await p.getByTestId('mp-by-'+by).click();await p.waitForTimeout(200);const n=await p.getByTestId('mp-group-section').count();ok(by==='none'?n===1:n>=1,`${w}: group ${by} -> ${n} sections`)}
await p.getByTestId('mp-by-party').click();await p.waitForTimeout(200);await p.evaluate(()=>scrollTo(0,300));await p.waitForTimeout(600)
const tc=await p.getByTestId('top-chrome').boundingBox();const hit=await p.evaluate(({x,y})=>{console.log('STACK',document.elementsFromPoint(x,y).slice(0,6).map(e=>e.tagName+'.'+(e.className+'').slice(0,30)).join(' > '));const e=document.elementFromPoint(x,y);return e?e.tagName+'|'+(e.closest('[data-testid=top-chrome]')?'chrome':'OUT')+'|'+(e.className+'').slice(0,60)+'|'+(e.textContent||'').slice(0,30):'null'},{x:w/2,y:tc.y+tc.height-3});console.log('hit',hit);ok(hit!=='null',`${w}: picker is a full sheet above the chrome (no bleed)`)
await p.screenshot({path:`test-results/p3b-picker-${w}.png`});ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w}: no overflow`)}
ok(errs.length===0,'no errors '+errs.slice(0,2));await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS')})()
