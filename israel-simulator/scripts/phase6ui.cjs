const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w}px ${n}: no overflow`)
const shot=n=>p.screenshot({path:`test-results/p6-${n}-${w}.png`})
const row=async n=>{const hb=await p.getByTestId('back-month').boundingBox(),h1=await p.locator('h1').first().boundingBox();ok(Math.abs(hb.y+hb.height/2-(h1.y+h1.height/2))<14,`${w}: ${n} header one row`)}
const noOverlap=async n=>{const d=await p.locator('[data-dock]').boundingBox();const nav=await p.locator('nav').last().boundingBox().catch(()=>null);ok(d&&d.y+d.height<=h-40,`${w}: ${n} dock above nav`)}
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/m-public');await p.waitForTimeout(900);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
ok(await p.locator('[data-testid=pub-grid] > button').count()===4,`${w}: 2x2 bento`)
const tiles=await p.locator('[data-testid=pub-grid] > button').evaluateAll(a=>a.map(e=>Math.round(e.getBoundingClientRect().top)));ok(new Set(tiles).size===2,`${w}: two rows of tiles`)
const texts=await p.locator('[data-testid=net-post] p').allInnerTexts();ok(new Set(texts).size===texts.length&&texts.length>=3,`${w}: feed posts unique (${texts.length})`)
ok(await p.getByTestId('feed-reply').count()===1,`${w}: reply pill`)
await row('hub');await ovf('hub');await shot('hub')
// meeting
await p.getByTestId('pub-meet').click();await p.waitForTimeout(600);ok((await p.getByTestId('back-month').innerText()).includes('אנשים ותקשורת'),`${w}: meeting back pill`)
ok(await p.getByTestId('mp-quick').count()===1,`${w}: quick filters`);await p.getByTestId('mp-q-coalition').click().catch(()=>{});await p.getByTestId('mp-q-co').click();await p.waitForTimeout(300)
ok(await p.locator('[data-testid=meet-picker] li').count()>0,`${w}: coalition filter has rows`)
await row('meet');await ovf('meet');await shot('meet')
await p.getByTestId('back-month').click();await p.waitForTimeout(400)
// social
await p.getByTestId('pub-social').click();await p.waitForTimeout(500)
ok(!/[\u{1F300}-\u{1FAFF}]/u.test(await p.innerText('main')),`${w}: no emoji in social`)
ok(await p.locator('[data-testid^=net-]').count()===4,`${w}: 4 platforms`);ok(await p.getByTestId('forecast-chips').count()===1,`${w}: forecast chips`);ok(await p.getByTestId('last-post').count()===1,`${w}: last-post card`)
await row('social');await ovf('social');await shot('social');await p.getByTestId('back-month').click();await p.waitForTimeout(400)
// interview
await p.getByTestId('pub-interview').click();await p.waitForTimeout(500);await p.locator('[data-testid^=iv-]').first().click()
ok((await p.innerText('main')).includes('רגוע וענייני')&&!(await p.innerText('main')).includes('ועניני '),`${w}: spelling`);ok((await p.getByTestId('interview-go').innerText()).includes('יציאה לראיון'),`${w}: CTA text`)
await noOverlap('interview');await row('interview');await ovf('interview');await shot('interview');await p.getByTestId('back-month').click();await p.waitForTimeout(400)
// tour
await p.goto(U+'#/m-field');await p.waitForTimeout(600);await p.getByTestId('tour-open').click();await p.waitForTimeout(500)
const tt=await p.locator('[role=tab]').evaluateAll(a=>a.map(e=>Math.round(e.getBoundingClientRect().top)));ok(new Set(tt).size===1&&tt.length===4,`${w}: 4 tabs single row`)
const pct=await p.locator('[data-testid=tour-regions] button b[dir=ltr]').allInnerTexts();ok(pct.length>=5&&pct.every(x=>/^(<0\.1|\d)/.test(x.replace('%',''))),`${w}: regional % non-zero (${pct.join(',')})`)
await p.locator('[data-testid=tour-regions] button').first().click();ok((await p.getByTestId('tour-go').innerText()).includes('יציאה לסיור ב'),`${w}: dynamic CTA`);await noOverlap('tour');await row('tour');await ovf('tour-regions');await shot('tour-regions')
for(const t of ['segment','site','mission']){await p.getByTestId(`tour-tab-${t}`).click();await p.waitForTimeout(300);await p.locator('main [aria-pressed]').nth(t==='segment'?1:0).click().catch(()=>{});await ovf('tour-'+t);await shot('tour-'+t)}
ok(await p.locator('[data-testid=tour-missions] button').count()===4,`${w}: 4 missions`)
await p.getByTestId('tour-tab-site').click();ok(await p.locator('[data-testid=tour-sites] button').count()>=10,`${w}: sites`)
await p.getByTestId('tour-tab-region').click();await p.getByTestId('mod-media').click();await p.locator('[data-testid=tour-regions] button').first().click();const l=await p.getByTestId('tour-go').innerText();await p.getByTestId('tour-go').click();await p.waitForTimeout(600);ok(await p.getByTestId('public-menu').count()===1,`${w}: tour launched and returned (${l})`)
ok(errs.length===0,`${w} console errors ${errs.slice(0,2)}`);await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS')})()
