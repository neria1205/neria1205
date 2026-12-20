const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const T=`${w}`;const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${T} ${n}: no overflow`)
const pct=async()=>Number(((await p.getByTestId('deal-preview').innerText()).match(/סיכוי קבלה\s*(\d+)%/)||[])[1])
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByRole('radio',{name:/לשחק ח"כ אמיתי/}).click();await p.getByTestId('real-mk-search').fill('איזנקוט');await p.waitForTimeout(300);await p.getByTestId('real-mk-card').first().click()
await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(300);if(await p.getByTestId('ceremony-skip').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/knesset');await p.waitForTimeout(700);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
await p.getByTestId('kn-tab-coalition').click();await p.waitForTimeout(500);await p.getByTestId('neg-open').click();await p.waitForTimeout(400)
ok((await p.getByTestId('talks-sheet').innerText()).includes('תמורות קואליציוניות מוצעות'),`${T} concessions heading`)
for(const id of ['ministry','newMin','deputy','mdeputy','committee','flagship'])ok(await p.getByTestId('sec-'+id).count()===1,`${T} section ${id}`)
let last=await pct()
const open=async id=>{const s=p.getByTestId('sec-'+id);if(await s.locator('button').first().getAttribute('aria-expanded')!=='true')await s.locator('button').first().click();await p.waitForTimeout(150)}
await open('newMin');await p.getByTestId('sec-newMin').getByRole('button',{name:'המשרד לפיתוח הפריפריה'}).click();await p.waitForTimeout(150)
let n=await pct();ok(n>last,`${T} new ministry raises odds ${last}->${n}`);last=n
ok((await p.getByTestId('tradeoffs').count())===1,`${T} trade-off pills`)
await open('deputy');await p.getByTestId('sec-deputy').getByTestId('pick-row').first().click();await p.waitForTimeout(150);n=await pct();ok(n>=last,`${T} deputy ${last}->${n}`);last=n
await open('committee');await p.getByTestId('sec-committee').getByRole('button',{name:'ועדת צעירים ודיור'}).click();await p.waitForTimeout(150);n=await pct();ok(n>=last,`${T} committee ${last}->${n}`);last=n
await open('flagship');if(await p.getByTestId('sec-flagship').getByTestId('pick-row').count()){await p.getByTestId('sec-flagship').getByTestId('pick-row').first().click();await p.waitForTimeout(150)}
const pv=await p.getByTestId('deal-preview').innerText();ok(pv.includes('משרד חדש')&&pv.includes('ועדה חדשה')&&pv.includes('בסמכותך כראש הממשלה'),`${T} summary lists concessions`)
ok((await p.getByTestId('talks-summary').innerText()).includes('מנדטים'),`${T} sticky summary`)
await ovf('sheet');await p.screenshot({path:`test-results/p19-${w}.png`})
const bar=await p.getByTestId('talks-submit').evaluate(e=>e.getBoundingClientRect().bottom);ok(bar<=h,`${T} submit in viewport`)
await p.getByTestId('talks-submit').click();await p.waitForTimeout(500);ok(await p.getByTestId('talks-result').count()===1,`${T} result`)
ok(errs.length===0,`${T} no errors ${errs.join('|')}`);await ctx.close()}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
