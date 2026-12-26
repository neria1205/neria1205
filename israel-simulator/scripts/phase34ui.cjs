const { chromium } = require('playwright'); const fs=require('fs'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
const REC=fs.readFileSync(__dirname+'/recs100.fixture.json','utf8'), HOLD=fs.readFileSync(__dirname+'/holder100.fixture.json','utf8')
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const mk=async(fx)=>{const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage()
  await p.goto(U+'#/home');await p.waitForTimeout(800);await p.evaluate(s=>{window.__game.setState({game:JSON.parse(s)})},fx);await p.evaluate(()=>{location.hash='#/negotiation'});await p.waitForSelector('[data-testid=neg-screen]',{timeout:6000});await p.waitForTimeout(500);return {ctx,p}}
 const ovf=async(p,n)=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 const st=p=>p.evaluate(()=>{const g=window.__game.getState().game;const e=(g.career61.election)||null;return {phase:g.phase,recs:e&&e.recs?e.recs.stage:null,mandate:e?e.mandate:null,left:e?e.actionsLeft:0}})
 // ---- recommendations round
 {const {ctx,p}=await mk(REC)
  ok(await p.getByTestId('neg-screen').getAttribute('data-mode')==='recs',`${w} recs mode right after the election (party is not the largest)`)
  ok(/המלצות לנשיא/.test(await p.getByTestId('neg-meter').innerText())&&/\/\s*61/.test(await p.getByTestId('neg-meter').innerText()),`${w} meter reads recommendations / 61`)
  ok(await p.getByTestId('neg-recs-note').count()===1,`${w} explanatory note`)
  ok(await p.getByTestId('neg-days').count()===1,`${w} days pill`)
  await p.getByTestId('neg-party-open').first().click();await p.waitForTimeout(400)
  ok(await p.getByTestId('add-rotation').count()===1,`${w} rotation chip exists`)
  const g0=await p.getByTestId('neg-gauge').innerText();await p.getByTestId('add-rotation').click();await p.waitForTimeout(300)
  const g1=await p.getByTestId('neg-gauge').innerText();ok(g0!==g1||/100/.test(g1),`${w} rotation changes the acceptance gauge (${g0.replace(/\s+/g,' ')} -> ${g1.replace(/\s+/g,' ')})`)
  ok(await p.locator('[data-testid=neg-chip]').count()>=1,`${w} rotation shows as a filled chip`)
  ok(!(await p.getByTestId('neg-submit').isDisabled()),`${w} submit enabled with rotation only`)
  await ovf(p,'recs table');ok(!EMO.test(await p.getByTestId('neg-screen').innerText()),`${w} no emoji`);await p.screenshot({path:`test-results/p34-recs-${w}.png`})
  await p.getByTestId('neg-submit').click();await p.waitForTimeout(600);ok(await p.getByTestId('neg-result').count()===1,`${w} result shown`)
  const bar=await p.getByTestId('neg-recs-end').boundingBox();ok(bar&&bar.height>=47,`${w} end-round button height`)
  let guard=0;while((await st(p)).recs==='recommend'&&guard++<4){await p.getByTestId('neg-recs-end').click();await p.waitForTimeout(400)}
  const s1=await st(p);ok(s1.recs==='holder'||s1.mandate===true,`${w} after the rounds the President assigns the mandate (${JSON.stringify(s1)})`);await ctx.close()}
 // ---- parallel talks while another leader holds the mandate
 {const {ctx,p}=await mk(HOLD)
  ok(await p.getByTestId('neg-tabs').count()===1,`${w} two tabs`)
  ok(/מגעים עם בעל המנדט/.test(await p.getByTestId('neg-tab-holder').innerText())&&/יוזמה לקואליציה חלופית/.test(await p.getByTestId('neg-tab-alt').innerText()),`${w} tab labels`)
  await ovf(p,'holder tab');await p.screenshot({path:`test-results/p34-holder-${w}.png`})
  ok(await p.getByTestId('neg-screen').getAttribute('data-mode')==='partner',`${w} tab 1 = entry terms with the holder`);ok(await p.getByTestId('neg-nosit').count()===1,`${w} "won't sit" button`)
  await p.getByTestId('neg-tab-alt').click();await p.waitForTimeout(400)
  ok(await p.getByTestId('neg-screen').getAttribute('data-mode')==='recs',`${w} tab 2 = alternative bloc`)
  await p.getByTestId('neg-party-open').first().click();await p.waitForTimeout(300);ok(await p.getByTestId('add-rotation').count()===1,`${w} rotation available in the alternative bloc`)
  await p.getByTestId('add-rotation').click();await p.getByTestId('neg-submit').click();await p.waitForTimeout(500);ok(await p.getByTestId('neg-result').count()===1,`${w} alt offer result`)
  await ovf(p,'alt tab');await p.screenshot({path:`test-results/p34-alt-${w}.png`})
  let guard=0;while((await st(p)).phase==='formation'&&guard++<12){const btn=p.getByTestId('neg-recs-end');if(!(await btn.count()))break;await btn.click();await p.waitForTimeout(350)}
  const s2=await st(p);ok(s2.phase==='simulation'||s2.mandate===true,`${w} ends in a government or the second mandate (${JSON.stringify(s2)})`)
  if(s2.mandate===true&&s2.phase!=='simulation'){await p.waitForTimeout(300);ok(await p.getByTestId('neg-screen').getAttribute('data-mode')==='formation',`${w} second mandate opens formation mode`);ok(await p.getByTestId('neg-swear').count()===1,`${w} swear bar`)}
  await ctx.close()}
}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
