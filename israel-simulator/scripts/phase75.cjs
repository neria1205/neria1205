const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++}
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
if(await p.waitForSelector('[data-testid=spotlight]',{timeout:2500}).then(()=>true,()=>false))await p.getByTestId('spot-dismiss').click()
await p.goto(U+'#/m-bills');await p.waitForSelector('[data-testid=legislation-sheet]');await p.waitForTimeout(500)
ok(await p.getByTestId('cm-badge').count()>0,'committee badge on bill cards')
const t=(await p.getByTestId('cm-badge').first().innerText());ok(/חבר\/ת בוועדה|לא בוועדה/.test(t),'badge text: '+t)
ok(await p.getByTestId('aide-locked').count()>0,'aide locked without hired aide')
ok((await p.getByTestId('aide-open').first().isDisabled()),'aide button disabled')
ok(await p.getByTestId('pair').count()>0&&await p.getByTestId('rollcall').count()>0,'pair + roll-call buttons')
// vote: overlay with who-voted
await p.getByRole('button',{name:'בעד',exact:true}).first().click();await p.waitForSelector('[data-testid=vote-overlay]');await p.getByTestId('vo-skip').click();await p.waitForTimeout(200)
ok(await p.getByTestId('my-seat').count()===1,'my seat highlighted')
ok((await p.getByTestId('vo-mine').innerText()).includes('בעד'),'my vote shown')
await p.getByTestId('vo-who').click();ok(await p.getByTestId('vo-who-list').count()===1&&(await p.getByTestId('vo-who-list').innerText()).length>20,'who-voted breakdown')
await p.screenshot({path:'test-results/phase75-vote.png'})
await p.getByTestId('vo-skip').click()
// roll-call + pair
await p.getByTestId('rollcall').first().click();await p.waitForTimeout(200);ok((await p.getByTestId('rollcall').first().innerText()).includes('✓'),'roll-call requested')
// own bill + cosponsor
await p.getByTestId('leg-tab-mine').click();await p.getByTestId('draft-open').click();await p.getByLabel('שם החוק').fill('חוק בדיקה להפחתת מסים');await p.getByTestId('draft-submit').click();await p.waitForTimeout(300)
ok(await p.getByTestId('cosponsor-open').count()===1,'co-sponsor button on own bill before 1st reading')
await p.getByTestId('cosponsor-open').click();ok(await p.getByTestId('cosponsor-list').count()===1,'co-sponsor picker opens');await p.keyboard.press('Escape')
// law book
await p.getByTestId('leg-tab-laws').click();ok(await p.getByTestId('law-book').count()===1&&await p.getByTestId('world-rules').count()===1,'law book + world rules')
const ov=await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1);ok(!ov,'no horizontal overflow')
ok(errs.length===0,'no console errors '+errs.join('|'));await b.close();process.exit(bad?1:0)})()
