const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage()
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(500);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 await p.evaluate(()=>{const st=window.__game;const g=structuredClone(st.getState().game);const mine=g.career.partyId;g.leaks=[{id:'lk1',date:g.currentDate,kind:'scandal',headline:'דליפה ל-20:00: חומרי חקירה נגד בכיר/ה במפלגה',partyId:mine,fx:{popularity:-1.2,tension:1,satisfaction:0},status:'new',mine:true},{id:'lk2',date:g.currentDate,kind:'security',headline:'דליפה ל-20:00: פרטי דיון חשאי בקבינט הביטחוני',partyId:null,fx:{popularity:-0.4,tension:1,satisfaction:0},status:'new',mine:false}];g.nation=g.nation||{};if(g.nation.security){g.nation.security.fatigue=72;g.nation.security.rally=0.4}st.setState({game:g})})
 await p.evaluate(()=>{location.hash='#/government'});await p.waitForSelector('[data-testid=leaks-card]',{timeout:8000});await p.getByTestId('leaks-card').scrollIntoViewIfNeeded()
 ok(await p.getByTestId('leak-row').count()===2,`${w} two leaks listed`);ok(await p.getByTestId('leak-deny').count()===1,`${w} response buttons only on the player's own leak`)
 ok(await p.getByTestId('fatigue-card').count()===1&&/72/.test(await p.getByTestId('fatigue-card').innerText()),`${w} fatigue card shows 72`)
 ok(!EMO.test(await p.getByTestId('leaks-card').innerText()),`${w} no emoji`);await ovf('government hub');await p.screenshot({path:`test-results/p38-leaks-${w}.png`})
 await p.getByTestId('leak-confirm').click();await p.waitForTimeout(400);ok(/אושרה/.test(await p.getByTestId('leaks-card').innerText()),`${w} confirm updates status`)
 await p.evaluate(()=>{const st=window.__game;const g=structuredClone(st.getState().game);if(g.bills&&g.bills.length){g.bills[0].x={...(g.bills[0].x||{}),ag:{opinion:'opposed',text:'היועמ"שית: החוק פוגע בעקרונות חוקתיים ואי אפשר להגן עליו בבית המשפט',conflict:70}};g.bills[0].review={status:'pending',filedOn:g.currentDate,rulingOn:'2027-03-01',probability:40,factors:[],petitioner:'עתירה',interim:true}}st.setState({game:g})})
 await p.evaluate(()=>{location.hash='#/m-bills'});await p.waitForTimeout(900)
 if(await p.getByTestId('ag-badge').count()){ok(/מתנגדת/.test(await p.getByTestId('ag-badge').first().innerText()),`${w} AG badge on a bill card`);ok(await p.getByTestId('interim-badge').count()>0,`${w} interim order badge`);await ovf('bills')}else console.log('SKIP no bill card visible in this fixture')
 await ctx.close()}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
