const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage()
const shot=async(n,sel)=>{if(sel){const l=p.getByTestId(sel);if(await l.count())await l.first().scrollIntoViewIfNeeded();await p.waitForTimeout(250)}await p.screenshot({path:`test-results/show/${n}.png`});console.log('shot',n,sel&&await p.getByTestId(sel).count())}
const mut=f=>p.evaluate(`(()=>{const st=window.__game;const g=structuredClone(st.getState().game);(${f})(g);st.setState({game:g})})()`)
const go=h=>p.evaluate(h2=>{location.hash=h2},h)
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(500);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
// phase 1: opposition tab with constructive/dissolve
await go('#/opposition');await p.waitForSelector('[data-testid=gov-change]',{timeout:8000});await shot('1-no-confidence-dissolve','gov-change')
// phase 1: bills with ministerial panel
await go('#/m-bills');await p.waitForTimeout(900);await shot('1-bills-ministerial','ministerial-panel')
// phase 2: governance badges and bureau
await go('#/coalition');await p.waitForSelector('[data-testid=party-card]',{timeout:8000});await shot('2-governance-badges','gov-type')
// phase 2: campaign deals
await mut("g=>{const live=g.parties.filter(x=>x.seats>0);const [a,b,c,d]=live.slice(0,4).map(x=>x.id);g.phase='campaign';g.campaign={weeksLeft:16,reason:'בדיקה',proposal:null,log:[],strategy:{},deals:{surplus:[[a,b]],blocs:[{a:c,b:d,label:'רשימה משותפת: '+c+' + '+d}]}}}")
await p.evaluate(()=>{window.__game.getState().apply({type:'DIRECTOR_ELECTION',op:'sync'});location.hash='#/elections'});await p.waitForTimeout(700);await shot('2-election-deals','deals-list')
// phase 3: budget table
await mut("g=>{g.phase='simulation';delete g.campaign;g.economy.budgetApproved=false;g.government.primeMinisterId=g.career.personId;const co=g.parties.filter(x=>g.government.coalitionPartyIds.includes(x.id)&&x.id!==g.career.partyId);g.economy.budgetPlan={year:2027,reforms:['wagefreeze'],cycle:'one',demands:co.slice(0,3).map((x,i)=>({partyId:x.id,label:'x',deficit:0.3,status:['granted','open','trimmed'][i]}))}}")
await go('#/government');await p.waitForTimeout(900);const w=p.getByTestId('budget-table-wrap');if(await w.count()){await w.locator('summary').click()}await shot('3-budget-table','budget-table')
// phase 4: leaks + fatigue
await mut("g=>{g.leaks=[{id:'lk1',date:g.currentDate,kind:'scandal',headline:'דליפה ל-20:00: חומרי חקירה נגד בכיר/ה במפלגה',partyId:g.career.partyId,fx:{popularity:-1.2,tension:1,satisfaction:0},status:'new',mine:true},{id:'lk2',date:g.currentDate,kind:'security',headline:'דליפה ל-20:00: פרטי דיון חשאי בקבינט הביטחוני',partyId:null,fx:{popularity:-0.4,tension:1,satisfaction:0},status:'new',mine:false}];if(g.nation&&g.nation.security){g.nation.security.fatigue=72;g.nation.security.rally=0.4}}")
await go('#/government');await p.waitForTimeout(700);await shot('4-fatigue','fatigue-card');await shot('4-leaks','leaks-card')
// phase 4: AG + interim on a bill
await mut("g=>{if(g.bills&&g.bills.length){g.bills[0].x={...(g.bills[0].x||{}),ag:{opinion:'opposed',text:'היועמ\"שית: החוק פוגע בעקרונות חוקתיים ואי אפשר להגן עליו בבית המשפט',conflict:70}};g.bills[0].review={status:'pending',filedOn:g.currentDate,rulingOn:'2027-03-01',probability:40,factors:[],petitioner:'עתירה',interim:true}}}")
await go('#/m-bills');await p.waitForTimeout(900);await shot('4-ag-interim','ag-badge')
await b.close()})()
