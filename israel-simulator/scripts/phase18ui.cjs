const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){for(const mode of ['mk','pm']){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const T=`${w} ${mode}`;const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${T} ${n}: no overflow`)
const shot=n=>p.screenshot({path:`test-results/p18-${mode}-${n}-${w}.png`})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
if(mode==='mk'){await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3})}
else{await p.getByRole('radio',{name:/לשחק ח"כ אמיתי/}).click();await p.getByTestId('real-mk-search').fill('איזנקוט');await p.waitForTimeout(300);await p.getByTestId('real-mk-card').first().click()}
await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(300);if(await p.getByTestId('ceremony-skip').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/knesset');await p.waitForTimeout(700);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
// yesh atid leader
if(mode==='mk'){const head=p.getByTestId('party-group').filter({hasText:'יש עתיד'}).first();ok((await head.innerText()).includes('יאיר לפיד'),`${T} יש עתיד card shows יו"ר: יאיר לפיד`)}
await p.getByTestId('kn-tab-coalition').click();await p.waitForTimeout(500)
const txt=await p.getByTestId('negotiation-card').innerText()
ok(txt.includes('משא ומתן לחיזוק הקואליציה')&&!txt.includes('חיזוק הממשלה'),`${T} card title renamed`)
if(mode==='mk'){ok(await p.getByTestId('neg-locked').count()===1&&(await p.getByTestId('neg-locked').innerText()).includes('פתוח לרה"מ, שר בכיר או יו"ר מפלגה · באישור סופי של רה"מ'),`${T} locked hint text`);await ovf('coalition');await shot('locked')}
else{
 ok(await p.getByTestId('neg-open').count()===1&&(await p.getByTestId('neg-open').innerText()).includes('פתח מו"מ לחיזוק הקואליציה'),`${T} button label`)
 await p.getByTestId('neg-open').click();await p.waitForTimeout(400)
 ok(await p.getByTestId('talks-sheet').count()===1&&await p.getByTestId('portfolio').count()>=3,`${T} sheet with portfolios`)
 const c0=await p.getByTestId('deal-preview').innerText();ok(c0.includes('מנדטים לקואליציה')&&c0.includes('סיכוי קבלה'),`${T} live preview`)
 const before=Number((c0.match(/(\d+)%/)||[])[1]);await p.getByTestId('portfolio').nth(0).click();await p.getByTestId('portfolio').nth(1).click();await p.waitForTimeout(200)
 const c1=await p.getByTestId('deal-preview').innerText();const after=Number((c1.match(/(\d+)%/)||[])[1]);ok(after>=before&&c1.includes('תיקים מוצעים: 2'),`${T} offering portfolios updates preview (${before}% -> ${after}%)`)
 ok(c1.includes('בסמכותך כראש הממשלה'),`${T} PM authority line`)
 await ovf('talks sheet');await shot('sheet')
 const bar=await p.getByTestId('talks-submit').evaluate(e=>e.getBoundingClientRect().bottom);ok(bar<=h,`${T} submit button inside viewport`)
 await p.getByTestId('talks-submit').click();await p.waitForTimeout(500);ok(await p.getByTestId('talks-result').count()===1,`${T} result shown`);await shot('result')
}
ok(errs.length===0,`${T} no page errors ${errs.join('|')}`);await ctx.close()}}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
