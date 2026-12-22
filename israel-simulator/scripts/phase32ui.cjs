const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const mk=async()=>{const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage()
  await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי')
  await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:8000}).catch(()=>{});if(await p.getByTestId('ceremony-skip').count())await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(500);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(300);return {ctx,p}}
 const ovf=async(p,n)=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 const seed=(p,fn)=>p.evaluate(src=>{const st=window.__game;const g=structuredClone(st.getState().game);(new Function('g',src))(g);st.setState({game:g})},fn)
 const hash=(p,x)=>p.evaluate(h=>{location.hash=h},x)
 const {ctx,p}=await mk()
 // ---- press conference: locked for a regular MK
 await hash(p,'#/government');await p.waitForTimeout(700)
 const tile=p.getByTestId('tile-press');ok(await tile.count()===1,`${w} press tile exists`)
 ok(/נעול · נדרש תיק שר או ראשות מפלגה/.test(await tile.innerText()),`${w} locked subtitle`)
 ok((await tile.locator('svg').count())>=2,`${w} lock icon present`)
 await tile.click();await p.waitForTimeout(400);ok(await p.getByTestId('press-modal').count()===0,`${w} locked tile does not open the modal`)
 ok(/זמינה רק לראש הממשלה/.test(await p.locator('body').innerText()),`${w} explanatory toast`)
 await ovf(p,'locked press');await p.screenshot({path:`test-results/p32-locked-${w}.png`})
 // ---- unlocked: party leader
 await seed(p,"const pid=g.career.partyId;g.parties.find(x=>x.id===pid).leaderId=g.career.personId;g.career61.actionsLeft=4")
 await p.waitForTimeout(400);ok(!/נעול/.test(await p.getByTestId('tile-press').innerText()),`${w} unlocked for party leader`)
 await p.getByTestId('tile-press').click();await p.waitForSelector('[data-testid=press-modal]');await p.waitForTimeout(700)
 ok(await p.locator('[data-testid^=press-topic-]').count()===5&&await p.locator('[data-testid^=press-tone-]').count()===3,`${w} 5 topics + 3 tones`)
 ok(await p.getByTestId('press-do').isDisabled(),`${w} submit disabled until answered`)
 await p.getByTestId('press-topic-economy').click();await p.waitForTimeout(200)
 const qs=await p.locator('[data-testid^=press-q-]').count();ok(qs===2,`${w} two journalist questions`)
 ok(/חדשות 12|כאן 11|ערוץ 14|הארץ|ישראל היום|ynet|רשת 13|גלי צה/.test(await p.getByTestId('press-modal').innerText()),`${w} outlets named`)
 await p.getByTestId('press-tone-firm').click()
 for(const q of ['economy-0','economy-1'])await p.getByTestId(`press-a-${q}-direct`).click()
 const bb=await p.getByTestId('press-do').boundingBox();ok(bb&&bb.height>=47,`${w} submit height ${bb&&Math.round(bb.height)}`)
 await ovf(p,'press modal');await p.screenshot({path:`test-results/p32-press-${w}.png`})
 ok(!EMO.test(await p.getByTestId('press-modal').innerText()),`${w} no emoji`)
 await p.getByTestId('press-do').click();await p.waitForSelector('[data-testid=press-result]');await p.waitForTimeout(500)
 ok(/מסיבת עיתונאים בנושא כלכלה/.test(await p.getByTestId('press-result').innerText()),`${w} headline shown`)
 await p.screenshot({path:`test-results/p32-press-result-${w}.png`});await p.getByTestId('press-close').click();await p.waitForTimeout(300)
 // ---- budget card for the PM
 await seed(p,"g.government.primeMinisterId=g.career.personId;g.economy.budgetApproved=false;g.economy.budgetOverdueMonths=1")
 await hash(p,'#/government');await p.waitForTimeout(700)
 ok(await p.getByTestId('budget-card').count()===1,`${w} budget card on the government hub`)
 ok(/הגשת תקציב המדינה להצבעה/.test(await p.getByTestId('budget-card').innerText()),`${w} card text`)
 await ovf(p,'budget card');await p.screenshot({path:`test-results/p32-budget-${w}.png`})
 const sb=await p.getByTestId('budget-submit').boundingBox();ok(sb&&sb.height>=47,`${w} budget button height`)
 await p.getByTestId('budget-submit').click();await p.waitForTimeout(700)
 ok(await p.getByTestId('budget-card').count()===0||/נפל|ייפול/.test(await p.locator('body').innerText()),`${w} budget voted`)
 const st=await p.evaluate(()=>{const g=window.__game.getState().game;const b=g.bills.find(x=>x.x&&x.x.budget!==undefined);return b?b.stage+'|'+b.title:''})
 ok(/^(passed|failed)\|חוק תקציב המדינה \d{4}$/.test(st),`${w} bill resolved: ${st}`)
 // ---- no placeholder names anywhere in parties
 await hash(p,'#/m-knesset');await p.waitForTimeout(700)
 ok(!/מועמד\/ת בדיוני/.test(await p.locator('body').innerText()),`${w} no placeholder names (knesset)`)
 const bad=await p.evaluate(()=>window.__game.getState().game.members.filter(m=>/מועמד\/ת בדיוני/.test(m.fullName)).length);ok(bad===0,`${w} zero placeholder members`)
 await ctx.close()
}
await b.close();console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0)})()
