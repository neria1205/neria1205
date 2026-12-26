const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w}px ${n}: no overflow`)
const shot=n=>p.screenshot({path:`test-results/p8-${n}-${w}.png`,fullPage:false})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/m-party');await p.waitForTimeout(900);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(500)
const hb=await p.getByTestId('back-month').boundingBox(),h1=await p.locator('h1').first().boundingBox();ok(Math.abs(hb.y+hb.height/2-(h1.y+h1.height/2))<14,`${w}: header one row`)
const tabs=await p.locator('[data-testid^=ptab-]:not([data-testid=ptab-rail])').evaluateAll(a=>a.map(e=>({t:Math.round(e.getBoundingClientRect().top),clip:e.scrollWidth>e.clientWidth+1})));ok(tabs.length===4&&new Set(tabs.map(x=>x.t)).size===1&&!tabs.some(x=>x.clip),`${w}: 4 tabs one row unclipped`)
ok(await p.getByTestId('org-card').count()===5,`${w}: 5 org tiles`);const xs=await p.getByTestId('org-card').evaluateAll(a=>a.map(e=>Math.round(e.getBoundingClientRect().left)));ok(new Set(xs).size<=2,`${w}: 2 columns`)
const hh=(await p.getByTestId('party-header').boundingBox()).height;ok(hh<130,`${w}: header summary compact (${Math.round(hh)})`);await ovf('org');await shot('org')
await p.getByTestId('ptab-camp').click();await p.waitForTimeout(300);ok((await p.getByTestId('party-header').boundingBox()).height<48,`${w}: summary collapsed`)
ok(await p.getByTestId('camp-rally').count()===1&&await p.getByTestId('camp-list-primaries').count()===1,`${w}: camp controls`);await ovf('camp');await shot('camp')
await p.getByTestId('ptab-voice').click();await p.waitForTimeout(300);ok(await p.locator('[data-testid^=speech-]:not([data-testid^=speech-go])').count()===5,`${w}: 5 voice cards`);await ovf('voice');await shot('voice')
await p.getByTestId('speech-go-message').click();await p.waitForTimeout(400);ok((await p.getByTestId('speech-go-message').innerText()).includes('נעשה'),`${w}: free message done`)
await p.getByTestId('ptab-moves').click();await p.waitForTimeout(300);ok(await p.getByTestId('moves-left').count()===0,`${w}: no moves-left badge`)
ok(await p.getByTestId('moves-ready').count()===1,`${w}: ready section`);ok(await p.getByTestId('move-locked').count()>=1,`${w}: locked cards`);await ovf('moves');await shot('moves')
ok(errs.length===0,`${w} console errors ${errs.slice(0,2)}`);await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS')})()
