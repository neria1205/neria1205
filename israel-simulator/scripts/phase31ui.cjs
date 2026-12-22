const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const mk=async()=>{const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>{console.log('ERR',e.message);fails++})
  await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByTestId('mode-from_scratch').click();await p.getByTestId('sub-activist').click();await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3})
  await p.getByTestId('confirm-career').click();await p.waitForTimeout(1200);if(await p.getByTestId('ceremony-skip').count())await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(500);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();return {ctx,p}}
 const ovf=async(p,n)=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 const seed=(p,fn)=>p.evaluate(src=>{const st=window.__game;const g=structuredClone(st.getState().game);(new Function('g',src))(g);st.setState({game:g})},fn)
 const hash=(p,x)=>p.evaluate(h=>{location.hash=h},x)
 const bigBox=async(loc,min,name,p)=>{const bb=await loc.boundingBox();ok(bb&&bb.height>=min-1,`${w} ${name} height ${bb&&Math.round(bb.height)}>=${min}`)}
 /* ---------- flow A: locked → found → hub → actions → leaders → Path A ---------- */
 {const {ctx,p}=await mk()
  await hash(p,'#/m-field');await p.waitForTimeout(500);await p.getByTestId('ftab-out').click();await p.waitForTimeout(300)
  await seed(p,'g.career61.funds=60;g.career.recognition=30')
  await p.waitForTimeout(200)
  ok(/₪60,000 \/ ₪80,000/.test((await p.getByTestId('mv-bar-funds').innerText()).replace(/\s+/g,' ')),`${w} locked: ₪60,000 / ₪80,000`)
  ok(/מוכרות 30 \/ 45/.test(await p.getByTestId('mv-bar-rec').innerText()),`${w} locked: מוכרות 30 / 45`)
  ok(await p.getByTestId('mv-found-open').isDisabled(),`${w} found button locked`)
  ok(/₪60,000 \/ ₪120,000/.test((await p.getByTestId('mv-pbar-funds').innerText()).replace(/\s+/g,' ')),`${w} party bar ₪x / ₪120,000`)
  await ovf(p,'locked progress');await p.screenshot({path:`test-results/p31-locked-${w}.png`})
  await seed(p,'g.career61.funds=100;g.career.recognition=50');await p.waitForTimeout(200)
  await bigBox(p.getByTestId('mv-found-open'),48,'found button',p);await p.getByTestId('mv-found-open').click();await p.waitForTimeout(300)
  const req=await p.getByTestId('mv-req').innerText();ok(/80,000/.test(req)&&/45\+/.test(req),`${w} requirement strip`)
  const n0=await p.getByTestId('mv-name').inputValue();await p.getByTestId('mv-dice').click();ok((await p.getByTestId('mv-name').inputValue())!==n0,`${w} dice changes the name`)
  ok((await p.locator('[data-testid^=mv-ideo-]').count())===6&&await p.getByTestId('mv-fade').count()===1,`${w} 6 ideologies + left fade`)
  ok(await p.getByTestId('mv-found-do').isDisabled(),`${w} found disabled until a goal is chosen`)
  for(const id of ['cost','rebuild','burden'])await p.getByTestId('mv-goal-'+id).click()
  ok(await p.getByTestId('mv-goal-education').isDisabled()&&/3 \/ 3/.test(await p.getByTestId('mv-goal-count').innerText()),`${w} max 3 goals`)
  await p.getByTestId('mv-goal-burden').click();await p.getByTestId('mv-ideo-socecon').click()
  await bigBox(p.getByTestId('mv-found-do'),48,'footer found',p);await ovf(p,'found modal');await p.screenshot({path:`test-results/p31-found-${w}.png`})
  ok(!EMO.test(await p.getByTestId('mv-found-modal').innerText()),`${w} no emoji in found modal`)
  await p.getByTestId('mv-found-do').click();await p.waitForSelector('[data-testid=mv-hub]');await p.waitForTimeout(300)
  ok(/חברתי-כלכלי/.test(await p.locator('main, body').first().innerText()),`${w} hub header shows ideology`)
  ok((await p.locator('[data-testid^=mv-kpi-]').count())===4,`${w} 4 KPI tiles`)
  const k1=await p.getByTestId('mv-kpi-members').innerText();ok(/\d,?\d* /.test(k1)&&/החודש/.test(k1),`${w} members + monthly delta pill`)
  ok(/₪\d+K/.test(await p.getByTestId('mv-kpi-treasury').innerText()),`${w} treasury ₪xK`);ok(/0 \/ 7/.test(await p.getByTestId('mv-kpi-branches').innerText()),`${w} branches 0 / 7`);ok(/%/.test(await p.getByTestId('mv-kpi-chance').innerText()),`${w} knesset chance %`)
  await ovf(p,'hub');await p.screenshot({path:`test-results/p31-hub-${w}.png`,fullPage:false})
  // leaders
  await seed(p,"const ids=g.career61.crm?g.career61.crm.rel:(g.career61.crm={rel:{},callsMonth:0,callsUsed:0,lastMeet:{}}).rel;for(const id of ['c-chair-1','c-inf-1','c-donor-1'])ids[id]=60")
  await p.getByTestId('mv-leader-add').click();await p.waitForTimeout(200)
  ok(await p.getByTestId('mv-picker').count()===1&&(await p.locator('[data-testid^=mv-leader-pick-]').count())>=3,`${w} picker lists allied contacts`)
  await p.screenshot({path:`test-results/p31-picker-${w}.png`})
  await p.getByTestId('mv-leader-pick-c-chair-1').click();await p.waitForTimeout(150);await p.getByTestId('mv-leader-pick-c-inf-1').click();await p.waitForTimeout(150);await p.keyboard.press('Escape');await p.waitForTimeout(200)
  ok((await p.locator('[data-testid^=mv-leader-c-]').count())===2,`${w} 2 leaders shown as avatars`);await bigBox(p.getByTestId('mv-leader-add'),44,'add leader',p)
  // actions
  await seed(p,'g.career61.mov.treasury=60;g.career61.actionsLeft=3')
  const t0=await p.getByTestId('mv-kpi-treasury').innerText();await p.getByTestId('mv-act-crowd').click();await p.waitForTimeout(250)
  ok((await p.getByTestId('mv-kpi-treasury').innerText())!==t0&&await p.getByTestId('mv-act-crowd').isDisabled(),`${w} crowdfunding raised treasury, locked for the month`)
  await p.getByTestId('mv-act-petition').click();await p.waitForTimeout(200);ok((await p.locator('[data-testid^=mv-goalpick-]').count())===2,`${w} petition picks a flagship goal`);await p.getByTestId('mv-goalpick-cost').click();await p.waitForTimeout(250)
  ok(await p.getByTestId('mv-act-petition').isDisabled(),`${w} petition done`)
  await seed(p,'g.career61.actionsLeft=3');await p.getByTestId('mv-act-branch').click();await p.waitForTimeout(200);ok((await p.locator('button[data-testid^=mv-region-]').count())===7,`${w} 7 regions to choose`);await p.getByTestId('mv-region-north').click();await p.waitForTimeout(250)
  ok(/1 \/ 7/.test(await p.getByTestId('mv-kpi-branches').innerText()),`${w} branch opened 1 / 7`)
  await ovf(p,'hub after actions')
  // exit card: locked party
  await seed(p,'g.career61.funds=20;g.career61.mov.treasury=50;g.career.recognition=58');await p.waitForTimeout(200)
  ok(await p.getByTestId('mv-party').isDisabled(),`${w} party locked below ₪120K total`)
  await p.getByTestId('mv-exit').scrollIntoViewIfNeeded();await p.screenshot({path:`test-results/p31-exit-locked-${w}.png`})
  await seed(p,'g.career61.funds=40;g.career61.mov.treasury=94;g.career.recognition=58');await p.waitForTimeout(200)
  ok(!(await p.getByTestId('mv-party').isDisabled()),`${w} party unlocked at ₪120K+ and recognition 55+`);await bigBox(p.getByTestId('mv-party'),44,'party button',p);await bigBox(p.getByTestId('mv-join'),44,'join button',p)
  const bb=await p.getByTestId('mv-exit').boundingBox();ok(bb.y+bb.height<h+4000,`${w} exit card rendered`)
  await p.getByTestId('mv-party').click();await p.waitForTimeout(200);await p.getByTestId('party-name-input').fill('קול השטח');await p.screenshot({path:`test-results/p31-partyname-${w}.png`});await p.getByTestId('party-name-do').click();await p.waitForTimeout(500)
  ok(await p.getByTestId('mv-hub').count()===0,`${w} Path A: movement became a party (hub gone)`)
  const pn=await p.evaluate(()=>{const g=window.__game.getState().game;return g.parties.find(x=>x.id===g.career.partyId)?.hebrewName})
  ok(pn==='קול השטח',`${w} Path A: leads קול השטח (${pn})`)
  await ctx.close()}
 /* ---------- flow B: join an existing party with a size-scaled reserved slot ---------- */
 {const {ctx,p}=await mk()
  await seed(p,"g.career61.funds=100;g.career.recognition=50");await hash(p,'#/m-field');await p.waitForTimeout(500);await p.getByTestId('ftab-out').click();await p.getByTestId('mv-found-open').click();await p.getByTestId('mv-goal-cost').click();await p.getByTestId('mv-found-do').click();await p.waitForSelector('[data-testid=mv-hub]')
  const slots=async()=>{await p.getByTestId('mv-join').click();await p.waitForSelector('[data-testid=mv-offers]');const t=await p.getByTestId('mv-offers').innerText();const m=[...t.matchAll(/#(\d+)–#(\d+)/g)].map(x=>[+x[1],+x[2]]);await p.keyboard.press('Escape');await p.waitForTimeout(200);return m}
  const small=await slots();ok(small.length>=3&&Math.min(...small.map(x=>x[0]))>=16,`${w} small movement: bottom-of-list slots ${JSON.stringify(small[0])}`)
  await seed(p,"const m=g.career61.mov;m.members=2400;m.branches=['north','south','haifa'];m.leaders=['c-chair-1','c-inf-1'];m.momentum=30");await p.waitForTimeout(200)
  const med=await slots();ok(Math.min(...med.map(x=>x[0]))>=5&&Math.min(...med.map(x=>x[0]))<=12,`${w} medium movement: realistic slots ${JSON.stringify(med[0])}`)
  await seed(p,"const m=g.career61.mov;m.members=3600;m.branches=['north','south','haifa','center','judea'];m.leaders=['c-chair-1','c-inf-1','c-donor-1','c-chair-2'];m.momentum=50");await p.waitForTimeout(200)
  await p.getByTestId('mv-join').click();await p.waitForSelector('[data-testid=mv-offers]');await p.waitForTimeout(700);await p.screenshot({path:`test-results/p31-offers-${w}.png`})
  const t=await p.getByTestId('mv-offers').innerText();const top=Math.min(...[...t.matchAll(/#(\d+)–#(\d+)/g)].map(x=>+x[1]));ok(top<=5&&top>=3,`${w} massive movement: top-5 slot (#${top})`)
  ok(/התאמה/.test(t)&&/מקום ריאלי|מקום גבולי|מקום לא ריאלי/.test(t),`${w} offers show compatibility + realism`);await ovf(p,'offers sheet');ok(!EMO.test(t),`${w} no emoji in offers`)
  const first=p.locator('[data-testid^=mv-offer-join-]').first();await bigBox(first,48,'offer join',p);const pid=(await first.getAttribute('data-testid')).replace('mv-offer-join-','');await first.click();await p.waitForTimeout(600)
  const r=await p.evaluate(()=>{const g=window.__game.getState().game;return {party:g.career.partyId,res:g.career61.reserved,stage:g.career.subStage,mov:!!g.career61.mov}})
  ok(r.party===pid&&r.res&&r.res.partyId===pid&&r.res.slot<=5&&r.stage==='1.5'&&!r.mov,`${w} Path B: joined ${pid}, slot #${r.res&&r.res.slot} reserved, candidate stage ${r.stage}`)
  await ctx.close()}
 /* ---------- month screen quick entry + the report card ---------- */
 {const {ctx,p}=await mk()
  await seed(p,"g.career61.funds=100;g.career.recognition=50");await hash(p,'#/m-field');await p.waitForTimeout(500);await p.getByTestId('ftab-out').click();await p.getByTestId('mv-found-open').click();await p.getByTestId('mv-goal-cost').click();await p.getByTestId('mv-found-do').click();await p.waitForSelector('[data-testid=mv-hub]')
  await hash(p,'#/month');await p.waitForTimeout(600);ok(await p.getByTestId('mv-quick').count()===1,`${w} quick-entry card on החודש שלי`);await bigBox(p.getByTestId('mv-quick'),56,'quick card',p);await ovf(p,'month screen');await p.screenshot({path:`test-results/p31-month-${w}.png`})
  await p.getByTestId('mv-quick').click();await p.waitForSelector('[data-testid=mv-hub]');ok(true,`${w} quick card opens the hub`)
  await ctx.close()}
}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS');process.exit(fails?1:0)})()
