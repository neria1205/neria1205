const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++}
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
const opts=await p.getByLabel('רקע',{exact:true}).locator('option').allInnerTexts();ok(opts.length===8,'A6: 8 backgrounds: '+opts.join('|'))
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('רקע',{exact:true}).selectOption('local');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
if(await p.waitForSelector('[data-testid=spotlight]',{timeout:2500}).then(()=>true,()=>false))await p.getByTestId('spot-dismiss').click()
await p.goto(U+'#/m-moves');await p.waitForTimeout(800);ok(await p.getByTestId('month-tasks').count()===1,'A6: old m-moves link lands on החודש שלי without crashing')
await p.goto(U+'#/m-party');await p.waitForSelector('[data-testid=party-hub]');ok(await p.locator('#career-moves').count()===1||(await p.locator('body').innerText()).includes('מהלכי קריירה'),'career moves reachable in the party hub')
ok(errs.length===0,'no console errors '+errs.join('|'))
await b.close();process.exit(bad?1:0)})()
