const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++}
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
if(await p.waitForSelector('[data-testid=spotlight]',{timeout:2500}).then(()=>true,()=>false))await p.getByTestId('spot-dismiss').click()
ok(await p.getByTestId('end-month-bar').isVisible(),'C1: end-of-month bar visible on the month screen')
// choice cards print what and when
await p.goto(U+'#/m-party');await p.getByTestId('ptab-moves').click();await p.waitForSelector('#career-moves');const whens=await p.getByTestId('move-card').allInnerTexts();ok(whens.length>=2&&whens.every(t=>/מיידי|חודש|בסיום|ההכרעה|הסקרים/.test(t)),'C2: '+whens.length+' action cards print effect+timing; e.g. '+whens[0])
// action -> change toast
const first=p.locator('#career-moves button:not([disabled])').first();await first.click();await p.waitForTimeout(500)
const pills=(await p.locator('[data-testid^=delta-pills]').allInnerTexts()).join('\n');ok(/[↑↓]/.test(pills)&&pills.split('\n').filter(Boolean).length<=3,'C1: change toast with arrows (≤3): '+pills.replace(/\n/g,' | '))
await p.screenshot({path:'test-results/phaseC123-actions.png'})
// end month -> short summary first, decision waiting (C3)
await p.goto(U+'#/m-month').catch(()=>{});await p.getByRole('button',{name:'סיום החודש'}).click();await p.waitForTimeout(300)
if(await p.getByRole('button',{name:'סיים חודש'}).count())await p.getByRole('button',{name:'סיים חודש'}).click()
await p.waitForSelector('[data-testid=month-summary]');const sum=await p.getByTestId('month-summary').innerText();ok(sum.length>10&&await p.getByTestId('month-edition').count()===1&&await p.getByTestId('summary-poll').count()===1,'C1: short summary shows first');
ok((await p.getByTestId('summary-headlines').locator('li').count())<=3,'≤3 headlines')
await p.screenshot({path:'test-results/phaseC123-summary.png'})
await p.getByRole('button',{name:'המשך לחודש הבא'}).click();await p.goto(U+'#/month');await p.waitForTimeout(600)
ok(await p.getByTestId('decision-open').count()===1||await p.locator('[data-testid=month-tasks]').count()===1,'month screen alive')
if(await p.getByTestId('decision-open').count()){await p.getByTestId('decision-open').click();await p.getByRole('button',{name:'או לבחור תגובה מוכנה'}).click();const pw=await p.getByTestId('preset-when').allInnerTexts();ok(pw.length>=2&&pw.every(t=>/עכשיו|בעוד|ללא/.test(t)),'C2/C3: decision presets print effect+timing: '+pw[0]);await p.screenshot({path:'test-results/phaseC123-decision.png'})}
else ok(false,'C3: a decision is waiting after month end')
const ov=await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1);ok(!ov,'no horizontal overflow')
ok(errs.length===0,'no console errors '+errs.join('|'));await b.close();process.exit(bad?1:0)})()
