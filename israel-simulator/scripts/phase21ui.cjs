const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u2B50\u2B55]/u
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const mk=async()=>{const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();p.on('pageerror',e=>{console.log('ERR',e.message);fails++});return p}
 const ovf=async(p,n)=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 const noEmoji=async(p,n)=>ok(!EMO.test(await p.evaluate(()=>document.body.innerText)),`${w} ${n}: no emoji`)
 const discl=async(p,n,exp)=>ok((await p.evaluate(()=>(document.body.innerText.match(/המשחק סאטירי ובדיוני/g)||[]).length))===exp,`${w} ${n}: satire disclaimer x${exp}`)
 // ---- Home
 let p=await mk();await p.goto(U+'#/home');await p.waitForSelector('[data-testid=hemi61]');await p.waitForTimeout(400)
 await ovf(p,'home');await noEmoji(p,'home');await discl(p,'home',1)
 ok(await p.getByTestId('hemi61').locator('svg text').count()===0,`${w} 61 / 120 sits below the arc (not inside svg)`)
 ok(await p.getByTestId('hemi61').locator('[dir=ltr]').innerText()==='61 / 120',`${w} 61 / 120 ltr`)
 ok(!/המשחק סאטירי/.test(await p.getByTestId('start-career').locator('xpath=ancestor::section').innerText()),`${w} hero has no disclaimer`)
 await p.screenshot({path:`test-results/p21-home-${w}.png`})
 // ---- Form
 await p.getByTestId('start-career').click();await p.waitForTimeout(300)
 ok(await p.getByTestId('opening-modes').locator('[role=radio]').count()===3,`${w} 3 mode cards`)
 ok(await p.getByTestId('mode-bottom_of_list').getAttribute('aria-checked')==='true','default mode selected');
 ok((await p.getByTestId('mode-bottom_of_list').evaluate(e=>getComputedStyle(e).borderTopWidth))==='2px',`${w} selected mode has 2px border`)
 ok(await p.getByTestId('gender-f').count()===1,`${w} gender visible for backbench`)
 await ovf(p,'form');await noEmoji(p,'form')
 await p.getByTestId('mode-real_mk').click();await p.waitForTimeout(200)
 ok(await p.getByTestId('gender-f').count()===0,`${w} gender hidden for real MK`)
 await p.getByTestId('real-mk-search').fill('איזנקוט');await p.waitForTimeout(300)
 const card=p.getByTestId('real-mk-card').first();ok(/מקום #\d+ ברשימה/.test(await card.innerText()),`${w} card shows list position`)
 ok(await p.getByTestId('real-mk-satire').count()===0,`${w} no satire strip before selecting`)
 await card.click();await p.waitForTimeout(200)
 ok(await p.getByTestId('real-mk-satire').count()===1,`${w} satire strip inside selected card`);await ovf(p,'picker');await noEmoji(p,'picker')
 await p.screenshot({path:`test-results/p21-form-${w}.png`})
 for(const m of ['from_scratch','bottom_of_list']){await p.getByTestId('mode-'+m).click();await p.waitForTimeout(100);ok(await p.getByTestId('mode-'+m).getAttribute('aria-checked')==='true',`${w} mode ${m} selectable`)}
 // sticky footer never covers party/difficulty: scroll to each and check not under the footer
 await p.getByTestId('mode-bottom_of_list').click()
 for(const l of ['מפלגה','רמת קושי']){const el=p.getByLabel(l);await el.evaluate(e=>e.scrollIntoView({block:'center'}));await p.waitForTimeout(100);const r=await el.boundingBox();const f=await p.getByTestId('confirm-career').boundingBox();ok(r.y+r.height<=f.y+1||r.y>=f.y+f.height-1,`${w} ${l} not covered by footer`)}
 // ---- ceremony (real MK = PM)
 await p.getByTestId('mode-real_mk').click();await p.getByTestId('real-mk-search').fill('איזנקוט');await p.waitForTimeout(300);await p.getByTestId('real-mk-card').first().click()
 await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]')
 ok(/שלב 1 מתוך 2/.test(await p.getByTestId('ceremony-step').innerText()),`${w} ceremony step 1/2`)
 ok(!/\/ת/.test(await p.getByTestId('ceremony').innerText()),`${w} ceremony text gendered`)
 ok(await p.getByTestId('toasts').isHidden().catch(()=>true),`${w} toasts hidden under ceremony`)
 ok(await p.getByTestId('ceremony').evaluate(e=>getComputedStyle(e).backgroundColor)==='rgb(11, 17, 32)',`${w} ceremony opaque`)
 ok(await p.evaluate(()=>[[.5,.97],[.5,.9],[.2,.95],[.8,.95]].every(([x,y])=>{const el=document.elementFromPoint(innerWidth*x,innerHeight*y);return !!el&&!!el.closest('[data-testid=ceremony]')})),`${w} nothing (nav / month pill) above the ceremony`)
 await discl(p,'ceremony',1);await noEmoji(p,'ceremony');await ovf(p,'ceremony')
 await p.getByTestId('ceremony-next').click();ok(/שלב 2 מתוך 2/.test(await p.getByTestId('ceremony-step').innerText()),`${w} ceremony step 2/2`)
 await p.getByTestId('ceremony-enter').click();await p.waitForTimeout(500)
 // ---- spotlight
 if(await p.getByTestId('spotlight').count()){
  for(let i=0;i<4;i++){await p.waitForTimeout(900)
   const ring=await p.getByTestId('spot-ring').boundingBox().catch(()=>null)
   ok(!!ring,`${w} step ${i+1} ring present`)
   const tid=['people-media','knesset','people-media','end-month'][i];const t=await p.locator(`[data-tour-id=${tid}]`).boundingBox()
   if(ring&&t)ok(Math.abs(ring.x-(t.x-6))<=3&&Math.abs(ring.width-(t.width+12))<=3&&Math.abs(ring.y-(t.y-6))<=3,`${w} step ${i+1} ring frames exact target`)
   ok((await p.getByTestId('spot-card').evaluate(e=>getComputedStyle(e).backgroundColor))==='rgb(19, 28, 49)',`${w} step ${i+1} tooltip opaque`)
   ok(await p.getByTestId('toasts').isHidden().catch(()=>true),`${w} step ${i+1} toasts hidden`)
   if(i===0)await p.screenshot({path:`test-results/p21-spot-${w}.png`})
   await p.getByTestId('spot-next').click()}
  ok(await p.getByTestId('spotlight').count()===0,`${w} tour closed after step 4`)
 } else ok(false,`${w} spotlight shown`)
 // ---- month page
 await p.goto(U+'#/month');await p.waitForTimeout(500)
 ok(/ראש הממשלה · חודש 1/.test(await p.getByTestId('month-role').innerText()),`${w} role merged into title badge`)
 await ovf(p,'month');await noEmoji(p,'month')
 const last=p.getByTestId('grp-ach');await last.scrollIntoViewIfNeeded();await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(200)
 const lb=await last.boundingBox();const nav=await p.getByTestId('end-month-bar').boundingBox();ok(lb.y+lb.height<=nav.y+1,`${w} last tile not covered by end-month pill`)
 // trust sync
 const hud=await p.evaluate(()=>document.body.innerText)
 await p.close()
}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL OK');process.exit(fails?1:0)})()
