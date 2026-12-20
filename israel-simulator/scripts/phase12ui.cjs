const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w}px ${n}: no overflow`)
const shot=n=>p.screenshot({path:`test-results/p12-${n}-${w}.png`})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/map');await p.waitForTimeout(900);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(500)
ok(await p.locator('h1').count()===1&&(await p.locator('h1').innerText()).includes('מפה'),`${w}: one-row header`);ok(await p.locator('[data-testid^=layer-][role=tab]').count()===3&&await p.getByTestId('layer-near').count()===0,`${w}: 3 tabs, no neighbours`)
const hasEl=!(await p.getByTestId('time-election').isDisabled());ok(true,`${w}: election toggle ${hasEl?'enabled (history exists)':'disabled'}`);if(hasEl){await p.getByTestId('time-election').click();ok(await p.getByTestId('region-card').innerText().then(t=>t.includes('בחירות')),`${w}: election mode`);await p.getByTestId('time-poll').click()}ok(await p.locator('[data-testid^=region-]:not([data-testid=region-card]):not([data-testid=region-shares])').count()===7,`${w}: 7 region paths`)
const mb=await p.getByTestId('map-card').boundingBox();ok(mb.height<=392,`${w}: map ≤392px (${Math.round(mb.height)})`)
const rc=await p.getByTestId('region-card').boundingBox();ok(rc.y<h-60,`${w}: region card visible above fold (y=${Math.round(rc.y)})`)
ok(await p.getByTestId('map-legend').count()===1,`${w}: legend`);ok(await p.getByTestId('sea-label').count()===4,`${w}: sea labels`)
// callouts fully inside svg box
const svg=await p.getByTestId('map-svg').boundingBox();for(const id of ['haifa','center','telaviv','jerusalem']){const bb=await p.getByTestId('callout-'+id).boundingBox();ok(bb.x>=svg.x-1&&bb.x+bb.width<=svg.x+svg.width+1,`${w}: callout ${id} not clipped`)}
await p.getByTestId('pins-toggle').click();ok(await p.getByTestId('news-pin').count()===0,`${w}: pins off`);await p.getByTestId('pins-toggle').click();const np=await p.getByTestId('news-pin').count();ok(np>=1,`${w}: pins on (${np})`)
await ovf('lead');await shot('lead')
await p.getByTestId('news-pin').first().click();await p.waitForTimeout(400);ok(await p.getByTestId('pin-card').count()===1,`${w}: pin sheet`);await shot('pin');await p.getByTestId('pin-news').click();await p.waitForTimeout(500);console.log(p.url());ok(/news/.test(p.url()),`${w}: pin → news`);await p.goBack();await p.waitForTimeout(700)
await p.getByTestId('layer-mine').click();await p.waitForTimeout(300);ok(await p.getByTestId('map-scale').count()===1&&await p.getByTestId('label-north').textContent().then(t=>/%/.test(t)),`${w}: scale + % labels`);ok(await p.getByTestId('callout-haifa').textContent().then(t=>/%/.test(t)),`${w}: callout % `)
ok(await p.getByTestId('tier').count()===1&&await p.getByTestId('strongest').count()===1,`${w}: mine card`);await ovf('mine');await shot('mine')
await p.getByTestId('layer-battle').click();await p.waitForTimeout(300);ok(await p.getByTestId('map-controls').count()===0,`${w}: no control row in battle`);ok(await p.getByTestId('map-battle-legend').count()===1&&await p.getByTestId('battle-card').count()===1,`${w}: battle legend+card`)
ok(!(await p.getByTestId('label-north').textContent()).includes('%'),`${w}: names only in battle`);await ovf('battle');await shot('battle')
await p.getByTestId('region-south').click({force:true});await p.waitForTimeout(250);await p.getByTestId('battle-tour').click();await p.waitForTimeout(900)
ok(await p.getByTestId('tour-sheet').count()===1,`${w}: tour opens`);ok(await p.getByTestId('tour-south').getAttribute('aria-pressed').then(v=>v==='true'),`${w}: south preselected`)
ok(errs.length===0,`${w} console errors ${errs.slice(0,2)}`);await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS')})()
