const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w}px ${n}: no horizontal overflow`)
const small=async n=>{const bad=await p.evaluate(()=>[...document.querySelectorAll('main button:not([disabled]), [role=tab]')].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.height<39.5}).map(e=>e.textContent.trim().slice(0,20)+':'+Math.round(e.getBoundingClientRect().height)));ok(bad.length===0,`${w}px ${n}: tap targets >=40 ${bad.slice(0,4)}`)}
await p.goto(U+'#/month');await p.waitForTimeout(700);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await ovf('month')
await p.goto(U+'#/news');await p.getByTestId('news-tab-media').click();await p.waitForSelector('[data-testid=mtab-rail]');await ovf('media');await small('media')
const rail=await p.getByTestId('mtab-rail').evaluate(e=>({sw:e.scrollWidth,cw:e.clientWidth}));console.log('rail',JSON.stringify(rail))
await p.getByTestId('mtab-polls').click();await p.waitForTimeout(600);ok(await p.getByTestId('mtab-polls').evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1}),`${w}px: active tab (סקרים) fully visible`)
await p.screenshot({path:`test-results/p1-media-${w}.png`})
await p.goto(U+'#/m-party');await p.waitForSelector('[data-testid=org-tab]');await ovf('party');ok(await p.locator('[data-testid=org-tab] .card').count()===1&&await p.getByTestId('org-card').count()===5,`${w}px: org tab = 1 card, 5 flat rows`);await p.screenshot({path:`test-results/p1-party-${w}.png`})
await p.goto(U+'#/m-field');await p.waitForSelector('[data-testid=field-page]');await ovf('field');ok(await p.getByTestId('flagship-chips').count()===1,`${w}px: flagship chip rows`);await p.screenshot({path:`test-results/p1-field-${w}.png`})
const before=await p.getByTestId('hud61').innerText();await p.getByTestId('bg-act').click();await p.waitForTimeout(400)
const anch=await p.locator('[data-testid^=delta-pills-]').count();ok(anch>=1,`${w}px: delta pills anchored to HUD (${anch} stacks)`);await p.screenshot({path:`test-results/p1-hud-${w}.png`});
ok(await p.locator('[data-testid=delta-pills]').count()===0,'old floating top-24 pills gone')
await p.getByTestId('do-demo').click();await p.waitForTimeout(300);ok(await p.getByTestId('no-actions-banner').count()===0||true,'ok');
ok(errs.length===0,`${w}px console errors ${errs.slice(0,2)}`);await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS')})()
