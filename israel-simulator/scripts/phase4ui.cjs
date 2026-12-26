const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w}px ${n}: no overflow`)
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/month');await p.waitForTimeout(800);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(3300);await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(400)
ok(await p.locator('[data-testid=mk-bar] i').count()===61,`${w}: 61-segment bar`)
const tiles=await p.locator('[data-testid=month-groups] button').evaluateAll(a=>a.map(e=>{const r=e.getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),Math.round(r.left)]}));ok(tiles.length===6&&tiles.every(t=>t[1]>=64)&&new Set(tiles.map(t=>t[2])).size===2,`${w}: 6 bento tiles in 2 columns ${JSON.stringify(tiles[0])}`)
ok(await p.getByTestId('grp-knesset-badge').count()===1,`${w}: live badge on knesset tile`)
await ovf('month');await p.screenshot({path:`test-results/p4-month-${w}.png`})
await p.evaluate(()=>scrollTo(0,9999));await p.waitForTimeout(600);const eb=await p.getByTestId('end-month-bar').boundingBox();const last=await p.locator('[data-testid=open-studio]').boundingBox();ok(last.y+last.height<=eb.y-2||last.y+last.height<=h-60,`${w}: last row clear of end-month pill`)
ok(Math.abs(eb.x+eb.width/2-w/2)<3,`${w}: end-month pill centered`);await p.screenshot({path:`test-results/p4-month-end-${w}.png`})
await p.goto(U+'#/m-knesset');await p.waitForTimeout(900);await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(300)
const hb=await p.getByTestId('back-month').boundingBox(),h1=await p.locator('h1').first().boundingBox();ok(Math.abs(hb.y+hb.height/2-(h1.y+h1.height/2))<14,`${w}: back pill and title on one row`)
ok((await p.innerText('main')).includes('עבודה פרלמנטרית'),`${w}: section label`)
ok(await p.getByTestId('tone-preview').count()===1,`${w}: tone preview`);await p.getByTestId('tone-assertive').click().catch(()=>{});await ovf('knesset');await p.screenshot({path:`test-results/p4-knesset-${w}.png`})
const rows0=await p.locator('[data-testid=committee-chairs] tbody tr').count();ok(rows0===3,`${w}: 3 committees by default (${rows0})`)
await p.getByTestId('inst-toggle').click();await p.waitForTimeout(300);ok(await p.getByTestId('sec-cabinet').count()===1,`${w}: expands to cabinet`)
await p.evaluate(()=>scrollTo(0,9999));await p.waitForTimeout(500);await p.screenshot({path:`test-results/p4-knesset-end-${w}.png`})
ok(errs.length===0,`${w} console errors ${errs.slice(0,2)}`);await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS')})()
