const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++}
for(const w of [360,390]){const ctx=await b.newContext({viewport:{width:w,height:844},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
ok(await p.waitForSelector('[data-testid=spotlight]',{timeout:4000}).then(()=>true,()=>false),`${w} spotlight right after ceremony`)
await p.getByTestId('spot-dismiss').click()
const nav=await p.locator('nav[aria-label="ניווט מהיר"]').innerText()
ok(/אנשים/.test(nav)&&!/הממשלה/.test(nav),`${w} MK nav shows אנשים, not הממשלה`)
await p.goto(U+'#/m-bills');await p.getByRole('tab',{name:'החוקים שלי'}).click();await p.getByTestId('draft-open').click()
await p.getByLabel('שם החוק').fill('חוק לבדיקה חינם');await p.getByLabel('מה החוק עושה').fill('הגבלת כהונת ראש הממשלה');
ok(/הגבלת כהונה/.test(await p.locator('body').innerText()),`${w} rule-change label is a full phrase`)
await p.getByTestId('draft-submit').click()
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${w} no overflow`)
await p.screenshot({path:`test-results/phase70-${w}.png`})
ok(errs.length===0,`${w} no errors ${errs.join('|').slice(0,200)}`);await ctx.close()}
await b.close();process.exit(bad)})()
