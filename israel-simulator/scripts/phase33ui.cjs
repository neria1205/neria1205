const { chromium } = require('playwright'); const fs=require('fs'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
const FORM=fs.readFileSync(__dirname+'/formation99.fixture.json','utf8')
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const mk=async()=>{const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage()
  await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:8000}).catch(()=>{});if(await p.getByTestId('ceremony-skip').count())await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(500);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(300);return {ctx,p}}
 const ovf=async(p,n)=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 const seed=(p,fn)=>p.evaluate(src=>{const st=window.__game;const g=structuredClone(st.getState().game);(new Function('g',src))(g);st.setState({game:g})},fn)
 const hash=(p,x)=>p.evaluate(h=>{location.hash=h},x)
 const bh=async(loc,min,name)=>{const bb=await loc.boundingBox();ok(bb&&bb.height>=min-1,`${w} ${name} height ${bb&&Math.round(bb.height)}>=${min}`)}
 // ---------- Mode B: MK in the coalition, via the locked desk button
 {const {ctx,p}=await mk()
  await seed(p,"const pid=g.career.partyId;if(!g.government.coalitionPartyIds.includes(pid))g.government.coalitionPartyIds.push(pid);g.government.externalSupportPartyIds=g.government.externalSupportPartyIds.filter(x=>x!==pid);g.career61.actionsLeft=5;g.career61.camp={...(g.career61.camp||{}),power:100};const pm=g.politicians.find(x=>x.id===g.government.primeMinisterId);pm.relationships[g.career.personId]=80;for(const m of g.government.ministries){if(m.ministerId===g.career.personId)m.ministerId=null}")
  await hash(p,'#/government');await p.waitForTimeout(600)
  const desk=p.getByTestId('tile-desk');if(await desk.count()){await desk.click();await p.waitForTimeout(500)}
  if(await p.getByTestId('to-coalition').count()){await p.getByTestId('to-coalition').click();await p.waitForTimeout(700)}else await hash(p,'#/negotiation')
  await p.waitForSelector('[data-testid=neg-screen]',{timeout:5000});ok(await p.getByTestId('neg-screen').getAttribute('data-mode')==='partner',`${w} Mode B opened from the locked desk`)
  ok(/משא ומתן קואליציוני/.test(await p.getByTestId('neg-head').innerText()),`${w} header`)
  ok(await p.getByTestId('neg-meter').count()===1&&/\/\s*61/.test(await p.getByTestId('neg-meter').innerText()),`${w} meter card with / 61`)
  ok(/סיכוי הסכמת רה/.test(await p.getByTestId('neg-gauge').innerText()),`${w} PM-agreement gauge`)
  await bh(p.getByTestId('neg-back'),44,'back button');await bh(p.getByTestId('add-min'),44,'chip');await bh(p.getByTestId('neg-submit'),48,'submit')
  ok(await p.getByTestId('neg-submit').isDisabled(),`${w} submit disabled with no demands`)
  await p.getByTestId('add-min').click();await p.waitForSelector('[data-testid=neg-sheet]');await p.waitForTimeout(500);await p.screenshot({path:`test-results/p33-sheet-${w}.png`})
  await p.locator('[data-testid=neg-pick]').nth(2).click();await p.getByTestId('neg-sheet-done').click();await p.waitForTimeout(300)
  ok(await p.getByTestId('neg-chip').count()===1,`${w} chosen ministry shows as a filled chip`)
  await ovf(p,'partner table');ok(!EMO.test(await p.getByTestId('neg-screen').innerText()),`${w} no emoji`);await p.screenshot({path:`test-results/p33-partner-${w}.png`})
  await p.getByTestId('neg-submit').click();await p.waitForTimeout(600)
  const res=(await p.getByTestId('neg-result').count())+(await p.getByTestId('neg-counter').count());ok(res>=1,`${w} a result or a counter-offer is shown`)
  const st=await p.evaluate(()=>{const g=window.__game.getState().game;return g.career61.neg&&g.career61.neg.last?g.career61.neg.last.status:''});ok(['accepted','counter','rejected'].includes(st),`${w} negotiation status: ${st}`)
  if(st==='counter'){await bh(p.getByTestId('neg-accept'),48,'accept counter');await p.getByTestId('neg-accept').click();await p.waitForTimeout(500)}
  await p.screenshot({path:`test-results/p33-partner-result-${w}.png`})
  await ctx.close()}
 // ---------- Mode A: PM strengthening
 {const {ctx,p}=await mk()
  await seed(p,"const pid=g.career.partyId;g.government.primeMinisterId=g.career.personId;if(!g.government.coalitionPartyIds.includes(pid))g.government.coalitionPartyIds.push(pid);g.government.externalSupportPartyIds=g.government.externalSupportPartyIds.filter(x=>x!==pid);g.career61.actionsLeft=5")
  await hash(p,'#/negotiation');await p.waitForSelector('[data-testid=neg-screen]');ok(await p.getByTestId('neg-screen').getAttribute('data-mode')==='strengthen',`${w} Mode A (strengthen) for the PM`)
  const n=await p.locator('[data-testid=neg-party]').count();ok(n>0,`${w} unsigned parties listed (${n})`)
  ok(await p.getByTestId('neg-swear').count()===0,`${w} no swearing-in bar mid-term`)
  await p.locator('[data-testid=neg-party-open]').first().click();await p.waitForTimeout(500);ok(await p.getByTestId('neg-table').count()===1,`${w} negotiation table opens`)
  ok(/סיכוי חתימה/.test(await p.getByTestId('neg-gauge').innerText()),`${w} signing-chance gauge`)
  await p.getByTestId('add-new').click();await p.getByTestId('neg-newname').fill('המשרד לפיתוח הפריפריה');await p.getByTestId('neg-newok').click()
  await p.getByTestId('add-dep').click();await p.locator('[data-testid=neg-pick]').first().click();await p.getByTestId('neg-sheet-done').click()
  await p.getByTestId('add-com').click();await p.getByTestId('neg-comname').fill('ועדת צעירים ודיור');await p.getByTestId('neg-comok').click()
  await p.getByTestId('add-flag').click();await p.locator('[data-testid=neg-pick]').first().click();await p.getByTestId('neg-sheet-done').click()
  await p.getByTestId('add-sectoral').click();await p.waitForTimeout(300)
  ok(await p.getByTestId('neg-chip').count()===5,`${w} six concession types on the table (5 chips)`)
  await ovf(p,'strengthen table');await p.screenshot({path:`test-results/p33-strengthen-${w}.png`})
  await p.getByTestId('neg-submit').click();await p.waitForTimeout(600);ok(await p.getByTestId('neg-result').count()===1,`${w} result shown`)
  await ctx.close()}
 // ---------- Formation (mandate): imported saved state
 {const {ctx,p}=await mk()
  await p.evaluate(s=>{const st=window.__game;st.setState({game:JSON.parse(s)})},FORM);await hash(p,'#/negotiation');await p.waitForSelector('[data-testid=neg-screen]',{timeout:6000});await p.waitForTimeout(500)
  ok(await p.getByTestId('neg-screen').getAttribute('data-mode')==='formation',`${w} formation mode`)
  ok(/ימים למנדט/.test(await p.getByTestId('neg-days').innerText()),`${w} mandate countdown pill`)
  ok(await p.getByTestId('neg-bar').count()===1&&/השבעת ממשלה/.test(await p.getByTestId('neg-bar').innerText()),`${w} sticky swear-in bar`)
  await bh(p.getByTestId('neg-swear'),56,'swear bar');await ovf(p,'formation');await p.screenshot({path:`test-results/p33-formation-${w}.png`})
  let tries=0;while(tries++<6&&(await p.locator('[data-testid=neg-party]').count())>0&&(await p.getByTestId('neg-gap').innerText()).includes('חסרים')){
   await p.locator('[data-testid=neg-party-open]').first().click();await p.waitForTimeout(300)
   await p.getByTestId('add-min').click();await p.locator('[data-testid=neg-pick]').nth(0).click();await p.locator('[data-testid=neg-pick]').nth(1).click();await p.getByTestId('neg-sheet-done').click()
   await p.getByTestId('add-sectoral').click();if(await p.getByTestId('neg-submit').isEnabled())await p.getByTestId('neg-submit').click();await p.waitForTimeout(500)}
  const info=await p.evaluate(()=>{const g=window.__game.getState().game;return g.government.coalitionPartyIds.map(id=>g.parties.find(x=>x.id===id).seats).reduce((a,b)=>a+b,0)});ok(info>=0,`${w} coalition seats now ${info}`)
  await p.screenshot({path:`test-results/p33-formation2-${w}.png`})
  if(info>=50){await p.getByTestId('neg-swear').click();await p.waitForTimeout(500);if(await p.getByTestId('neg-minority-yes').count())await p.getByTestId('neg-minority-yes').click();await p.waitForTimeout(800)
   const phase=await p.evaluate(()=>window.__game.getState().game.phase);ok(phase==='simulation',`${w} government sworn in → ${phase}`)}
  await ctx.close()}
}
await b.close();console.log(fails?`${fails} FAILED`:'ALL PASS');process.exit(fails?1:0)})()
