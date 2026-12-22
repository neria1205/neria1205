const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage()
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(500);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 // government-change card (constructive vs dissolution)
 await p.evaluate(()=>{location.hash='#/opposition'});await p.waitForSelector('[data-testid=gov-change]',{timeout:8000});await p.waitForTimeout(400)
 ok(await p.getByTestId('constructive-card').count()===1&&await p.getByTestId('dissolve-card').count()===1,`${w} both mechanisms shown separately`)
 ok(/\/\s*61/.test(await p.getByTestId('nc-for').innerText())&&/\/\s*61/.test(await p.getByTestId('dis-for').innerText()),`${w} live X / 61 counters`)
 {const nc=+(/(\d+)/.exec(await p.getByTestId('nc-for').innerText())[1]),df=+(/(\d+)/.exec(await p.getByTestId('dis-for').innerText())[1]);ok((await p.getByTestId('constructive-go').isDisabled())===(nc<61)&&(await p.getByTestId('dissolve-go').isDisabled())===(df<61),`${w} buttons follow the 61 threshold (${nc}/${df})`)}
 for(const t of ['constructive-go','dissolve-go']){const bb=await p.getByTestId(t).boundingBox();ok(bb&&bb.height>=43,`${w} ${t} height ${bb&&Math.round(bb.height)}`)}
 await p.getByTestId('dissolve-card').scrollIntoViewIfNeeded();await ovf('gov-change');ok(!EMO.test(await p.getByTestId('gov-change').innerText()),`${w} no emoji`);await p.screenshot({path:`test-results/p35-govchange-${w}.png`})
 // ministerial committee panel on a private bill
 await p.evaluate(()=>{const st=window.__game;const g=structuredClone(st.getState().game);const me=g.career.personId;const spons=g.members.find(m=>m.status==='active'&&!g.government.coalitionPartyIds.includes(m.currentPartyId));g.bills.push({id:'bill-t1',title:'הצעת חוק פרטית לבדיקה',topic:'society',kind:'private',sponsorId:spons.id,sponsorPartyId:spons.currentPartyId,committeeId:null,stage:'proposed',stance:{economy:20},effects:[],cost:0,filibuster:false,delayTurns:0,mode:'auto',votes:[],history:[],createdDate:g.currentDate,x:{govStance:'oppose',govBy:'ai'}});g.bills.push({id:'bill-t2',title:'ההצעה שלי',topic:'society',kind:'private',author:'player',sponsorId:me,sponsorPartyId:g.career.partyId,committeeId:null,stage:'proposed',stance:{economy:20},effects:[],cost:0,filibuster:false,delayTurns:0,mode:'auto',votes:[],history:[],createdDate:g.currentDate,x:{govStance:'oppose',govBy:'ai'}});st.setState({game:g})})
 await p.evaluate(()=>{location.hash='#/m-bills'});await p.waitForTimeout(900)
 ok(await p.getByTestId('ministerial-panel').count()>=1,`${w} ministerial committee panel on private bills`)
 await ovf('legislation');await p.getByTestId('ministerial-panel').first().scrollIntoViewIfNeeded();await p.screenshot({path:`test-results/p35-bills-${w}.png`})
 await ctx.close()
}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
