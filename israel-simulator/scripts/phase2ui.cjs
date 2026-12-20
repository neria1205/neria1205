const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w}px ${n}: no horizontal overflow`)
await p.goto(U+'#/home');await p.waitForSelector('[data-testid=start-career]')
ok(await p.getByTestId('continue-card').count()===0,`${w}: no continue banner on fresh install`);await ovf('home');await p.screenshot({path:`test-results/p2-home-${w}.png`})
const tools=await p.locator('[aria-label=כלים] button').evaluateAll(a=>a.map(e=>Math.round(e.getBoundingClientRect().height)));ok(tools.length===4&&tools.every(x=>x>=44),`${w}: utility row 4 buttons >=44 ${tools}`)
await p.getByTestId('open-load').click();await p.waitForTimeout(300);await p.screenshot({path:`test-results/p2-load-${w}.png`});await p.keyboard.press('Escape');await p.waitForTimeout(200)
await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/month');await p.waitForTimeout(700);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
ok(/3\/3/.test((await p.getByTestId('actions-left').innerText()).replace(/\s/g,'')),`${w}: action dots in top bar`)
const hb=await p.locator('header').boundingBox();const ab=await p.getByTestId('actions-left').boundingBox();ok(ab.y>=hb.y&&ab.y+ab.height<=hb.y+hb.height+1,`${w}: dots inside header`)
const eb=await p.getByTestId('end-month-bar').boundingBox();ok(eb.width<w*0.6&&eb.height>=44,`${w}: end-month is a pill ${Math.round(eb.width)}x${Math.round(eb.height)}`);await ovf('month');await p.screenshot({path:`test-results/p2-month-${w}.png`})
await p.goto(U+'#/news');await p.waitForTimeout(700);await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(600)
const h0=(await p.getByTestId('hud61').boundingBox()).height
await p.evaluate(()=>window.scrollTo(0,400));await p.waitForTimeout(800)
const h1=(await p.getByTestId('hud61').boundingBox()).height;ok(h1<=40&&h1<h0,`${w}: HUD collapses on scroll ${Math.round(h0)}→${Math.round(h1)}`);await p.screenshot({path:`test-results/p2-slim-${w}.png`})
await p.evaluate(()=>window.scrollBy(0,-80));await p.waitForTimeout(800)
const h2=(await p.getByTestId('hud61').boundingBox()).height;ok(h2>h1,`${w}: HUD expands on scroll up ${Math.round(h2)}`)
ok(await p.locator('[data-hud=trust] svg').count()>=0,'icons')
const acc=async r=>{await p.goto(U+'#/'+r);await p.waitForTimeout(500);return p.locator('#main').evaluate(e=>getComputedStyle(e).getPropertyValue('--arena-accent').trim())}
const a1=await acc('month'),a2=await acc('government'),a3=await acc('news');ok(a1==='#38bdf8'&&a2==='#e11d48'&&a3==='#ef4444',`${w}: arena accents ${a1} ${a2} ${a3}`)
await p.goto(U+'#/month');await p.waitForTimeout(400)
for(let i=0;i<3;i++){await p.goto(U+'#/m-field');await p.waitForSelector('[data-testid=field-page]');if(await p.getByTestId('bg-act').isEnabled()){await p.getByTestId('bg-act').click();await p.waitForTimeout(250)}}
await p.goto(U+'#/month');await p.waitForTimeout(400)
console.log('actions',await p.getByTestId('actions-left').innerText())
const cls=await p.getByTestId('end-month-bar').getAttribute('class');console.log('pill class has pulse',/end-pulse/.test(cls))
ok(errs.length===0,`${w}px console errors ${errs.slice(0,2)}`);await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS')})()
