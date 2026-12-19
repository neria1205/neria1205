const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++}
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
if(await p.waitForSelector('[data-testid=spotlight]',{timeout:2500}).then(()=>true,()=>false))await p.getByTestId('spot-dismiss').click()
await p.goto(U+'#/m-bills');await p.waitForSelector('[data-testid=legislation-sheet]');await p.waitForTimeout(400)
await p.getByRole('button',{name:'בעד',exact:true}).first().click();await p.waitForSelector('[data-testid=vote-overlay]');ok(true,'overlay right after clicking בעד')
await p.getByTestId('vo-skip').click();await p.getByTestId('vo-skip').click();await p.waitForTimeout(200)
ok(await p.getByTestId('vote-locked').count()>=1,'A2: vote buttons replaced by locked badge')
ok((await p.getByTestId('vote-locked').first().innerText()).includes('הצבעת: בעד'),'badge text')
let overlays=0
for(let i=0;i<3;i++){
  await p.goto(U+'#/month');await p.waitForSelector('[data-testid=end-month-bar]')
  if(await p.waitForSelector('[data-testid=spotlight]',{timeout:500}).then(()=>true,()=>false))await p.getByTestId('spot-dismiss').click()
  await p.getByTestId('end-month-bar').getByRole('button').last().click()
  const yes=p.getByRole('button',{name:'סיים חודש'}); if(await yes.count())await yes.click()
  await p.waitForTimeout(900); overlays+=await p.getByTestId('vote-overlay').count()
  const c=p.getByRole('button',{name:'המשך לחודש הבא'}); if(await c.count())await c.click(); await p.waitForTimeout(200)
}
ok(overlays===0,'A1: 3 month ends, no vote overlay (found '+overlays+')')
ok(errs.length===0,'no console errors '+errs.join('|'));await b.close();process.exit(bad?1:0)})()
