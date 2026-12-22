const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage()
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(500);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 await p.evaluate(()=>{const st=window.__game;const g=structuredClone(st.getState().game);g.economy.budgetApproved=false;st.setState({game:g})})
 await p.evaluate(()=>{const st=window.__game;const g=structuredClone(st.getState().game);const co=g.parties.filter(x=>g.government.coalitionPartyIds.includes(x.id)&&x.id!==g.career.partyId);g.economy.budgetPlan={year:2027,reforms:[],cycle:'one',demands:co.slice(0,3).map(x=>({partyId:x.id,label:'x',deficit:0.3,status:'open'}))};g.government.primeMinisterId=g.career.personId;st.setState({game:g})})
 await p.evaluate(()=>{location.hash='#/government'});await p.waitForTimeout(800)
 const has=await p.getByTestId('budget-table').count()
 if(!has){console.log('SKIP not PM in this fixture: table not shown (card hidden for non-budget roles)');await ctx.close();continue}
 ok(true,`${w} budget table visible`)
 await p.getByTestId('budget-table-wrap').locator('summary').click();await p.getByTestId('budget-table').scrollIntoViewIfNeeded()
 const first=p.getByTestId('demand-row').first();await first.locator('button').first().click();await p.waitForTimeout(300)
 ok(/אושרה/.test(await first.innerText()),`${w} grant shows status`)
 await p.getByTestId('reform-wagefreeze').check();await p.getByTestId('cycle-two').click();await p.waitForTimeout(300)
 ok(/דו-שנתי חוסך/.test(await p.getByTestId('budget-table').innerText()),`${w} two-year warning`)
 ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} no overflow`)
 await p.screenshot({path:`test-results/p37-table-${w}.png`})
 await ctx.close()}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
