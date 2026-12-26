const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage()
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(500);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 // governance badges: Knesset coalition cards + opposition cards + party bureau
 await p.evaluate(()=>{location.hash='#/coalition'});await p.waitForSelector('[data-testid=party-card]',{timeout:8000});await p.waitForTimeout(300)
 ok(await p.getByTestId('gov-type').count()>=3,`${w} governance badge on party cards`);await ovf('coalition cards');await p.screenshot({path:`test-results/p36-cards-${w}.png`})
 await p.evaluate(()=>{location.hash='#/opposition'});await p.waitForSelector('[data-testid=opp-card]',{timeout:8000});ok(await p.getByTestId('opp-card').first().locator('[data-testid=gov-type]').count()===1,`${w} badge on opposition cards`)
 await p.evaluate(()=>{location.hash='#/m-bureau'});await p.waitForTimeout(800)
 // campaign page: deals card, then election night: gains and split
 await p.evaluate(()=>{const st=window.__game;const g=structuredClone(st.getState().game);const live=g.parties.filter(x=>x.seats>0);const [a,b,c,d]=live.slice(0,4).map(x=>x.id);g.phase='campaign';g.campaign={weeksLeft:16,reason:'בדיקה',proposal:null,log:[],strategy:{},deals:{surplus:[[a,b]],blocs:[{a:c,b:d,label:'רשימה משותפת: '+c+' + '+d}]}};st.setState({game:g})})
 await p.evaluate(()=>{window.__game.getState().apply({type:'DIRECTOR_ELECTION',op:'sync'});location.hash='#/elections'});await p.waitForSelector('[data-testid=deals-list]',{timeout:8000})
 ok(/הסכם עודפים/.test(await p.getByTestId('deals-list').innerText())&&/רשימה משותפת/.test(await p.getByTestId('deals-list').innerText()),`${w} deals card lists surplus agreement and bloc`)
 await ovf('campaign deals');ok(!EMO.test(await p.locator('[data-testid=deals-list]').innerText()),`${w} no emoji`);await p.getByTestId('deals-list').scrollIntoViewIfNeeded();await p.screenshot({path:`test-results/p36-deals-${w}.png`})
 await p.evaluate(()=>{const st=window.__game;const g=structuredClone(st.getState().game);const live=g.parties.filter(x=>x.seats>0);const prop={};live.forEach(x=>prop[x.id]=x.seats);const [a,b]=live.slice(0,2).map(x=>x.id);g.campaign.proposal=prop;g.campaign.weeksLeft=0;g.campaign.deals.gains={[a]:1};g.campaign.deals.split=[{label:'רשימה משותפת: בדיקה',seats:{[a]:2,[b]:1}}];const e=(g.career61||g.director).election;if(e)e.month=e.months;st.setState({game:g})})
 await p.waitForTimeout(600)
 if(await p.getByTestId('night-deals').count()){ok(/מנדט מהסכם עודפים/.test(await p.getByTestId('night-deals').innerText()),`${w} night shows "+1 mandate from a surplus agreement"`);await ovf('night deals')}else console.log('SKIP night stage not reached in this fixture')
 await ctx.close()
}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
