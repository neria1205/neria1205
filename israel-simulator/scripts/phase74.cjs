const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++}
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
let seen=false
for(let i=0;i<14&&!seen;i++){
  if(await p.waitForSelector('[data-testid=spotlight]',{timeout:600}).then(()=>true,()=>false))await p.getByTestId('spot-dismiss').click()
  await p.getByTestId('end-month-bar').getByRole('button').last().click()
  const yes=p.getByRole('button',{name:'סיים חודש'}); if(await yes.count())await yes.click()
  seen=await p.waitForSelector('[data-testid=vote-overlay]',{timeout:1500}).then(()=>true,()=>false)
  if(!seen){ const c=p.getByRole('button',{name:'המשך לחודש הבא'}); if(await c.count())await c.click() }
}
ok(seen,'vote overlay appears at month end')
if(seen){await p.waitForTimeout(500);await p.screenshot({path:'test-results/phase74-counting.png'})
 ok((await p.locator('[data-testid=vote-overlay]').innerText()).includes('סופרים קולות'),'counting label')
 await p.getByTestId('vo-skip').click();await p.waitForTimeout(200);ok(await p.getByTestId('vo-result').count()===1,'result after skip');await p.screenshot({path:'test-results/phase74-done.png'})
 for(let i=0;i<6&&await p.getByTestId('vote-overlay').count();i++){await p.getByTestId('vo-skip').click();await p.waitForTimeout(150);if(await p.getByTestId('vote-overlay').count()&&await p.getByTestId('vo-result').count())await p.getByTestId('vo-skip').click();await p.waitForTimeout(250)}
 await p.waitForTimeout(300);ok(await p.getByRole('button',{name:'המשך לחודש הבא'}).count()===1,'report opens after the votes')}
ok(errs.length===0,'no console errors '+errs.join('|'));await b.close();process.exit(bad?1:0)})()
