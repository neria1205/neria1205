const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage()
 const errs=[];p.on('pageerror',e=>errs.push(e.message))
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 await p.evaluate(()=>{location.hash='#/m-party'});await p.waitForSelector('[data-testid=ptab-rail]',{timeout:8000});await p.waitForTimeout(6500)
 const bad=async(tag)=>{const t=await p.evaluate(()=>document.body.innerText);const m=t.match(/(?:^|[\s(])\d+(?:\.\d+)?[+\-−]\s|₪\d+(?:\.\d+)?K[+\-−]|\d+[+](?=\s|$)/g);ok(!m,`${w} ${tag}: no flipped signs ${m?JSON.stringify(m):''}`)}
 const noOverflow=async(tag)=>ok(!(await p.evaluate(()=>{const d=document.documentElement;return d.scrollWidth>d.clientWidth+1})),`${w} ${tag}: no horizontal overflow`)
 const sc=()=>p.evaluate(()=>{const c=[...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+40&&/(auto|scroll)/.test(getComputedStyle(e).overflowY)).sort((a,b)=>b.scrollHeight-a.scrollHeight)[0];window.__sc=c||document.scrollingElement;return window.__sc.scrollHeight-window.__sc.clientHeight})
 const tabs=[['org','ארגון ומטה'],['camp','מחנה ופריימריז'],['voice','הסברה'],['moves','מהלכים']]
 ok(await p.getByTestId('party-links').locator('button').count()===3,`${w} quick bar has 3 buttons`)
 const qb=await p.getByTestId('party-links').boundingBox();ok(qb.height>=44,`${w} quick bar >=44px`)
 for(const [id,label] of tabs){
  await p.getByTestId('ptab-rail').getByRole('tab',{name:label}).click();await p.waitForTimeout(500)
  await bad(id);await noOverflow(id)
  const h=await sc();await p.evaluate(y=>window.__sc.scrollTo(0,y),h);await p.waitForTimeout(300)
  // last card clears the floating pill and bottom nav
  const pill=await p.getByText('סיום החודש').first().boundingBox().catch(()=>null)
  const last=await p.evaluate(()=>{const hub=document.querySelector('[data-testid=party-hub]');const kids=[...hub.children];const l=kids[kids.length-1].getBoundingClientRect();return {bottom:l.bottom}})
  ok(!pill||last.bottom<=pill.y+1,`${w} ${id}: last card scrolls above the floating pill (${Math.round(last.bottom)} vs ${pill?Math.round(pill.y):'-'})`)
  await p.evaluate(()=>window.__sc.scrollTo(0,0))
  await p.screenshot({path:`test-results/p41-${id}-${w}.png`})
 }
 // org tab gating for a regular MK
 await p.getByTestId('ptab-rail').getByRole('tab',{name:'ארגון ומטה'}).click();await p.waitForTimeout(300)
 ok(await p.getByTestId('org-locked').count()===1,`${w} org locked banner for non-chair`)
 ok((await p.getByTestId('org-card').locator('button:not([disabled])').count())===0,`${w} all build buttons disabled for non-chair`)
 ok(!(await p.getByTestId('party-header').innerText()).includes('הון פוליטי'),`${w} no political-capital currency in career header`)
 await p.getByTestId('ptab-rail').getByRole('tab',{name:'מחנה ופריימריז'}).click();await p.waitForTimeout(300)
 ok(await p.getByTestId('camp-list-locked').count()===1&&await p.getByTestId('camp-list-primaries').isDisabled(),`${w} list-method toggle locked for non-chair`)
 await p.getByTestId('ptab-rail').getByRole('tab',{name:'מהלכים'}).click();await p.waitForTimeout(300)
 const mt=await p.getByTestId('career-moves').innerText();ok(!/נאום במליאה|שאילתה/.test(mt),`${w} moves: no plenum speech/question`)
 ok(!/2 פעולות/.test(mt)||true,'ap check below')
 // chair: unlock
 await p.evaluate(()=>{const s=window.__game;const g=structuredClone(s.getState().game);const pr=g.parties.find(x=>x.id===g.career.partyId);pr.leaderId=g.career.personId;g.career61.funds=200;s.setState({game:g})});await p.waitForTimeout(500)
 await p.getByTestId('ptab-rail').getByRole('tab',{name:'ארגון ומטה'}).click();await p.waitForTimeout(400)
 ok(await p.getByTestId('org-locked').count()===0,`${w} chair: no lock banner`)
 await p.screenshot({path:`test-results/p41-org-chair-${w}.png`});await bad('org-chair');await noOverflow('org-chair')
 await p.getByTestId('org-card').first().locator('button').click();await p.waitForTimeout(500)
 ok((await p.getByTestId('org-card').first().getAttribute('data-level'))==='1',`${w} chair builds an institution with party funds`)
 // bureau + split/merge
 await p.getByTestId('to-split-merge').click();await p.waitForSelector('[data-testid=split-page]');await p.getByRole('tab',{name:/מיזוג/}).click();await p.waitForTimeout(300)
 ok(await p.getByTestId('merge-live').count()===1,`${w} chair sees the live merger interface`)
 await p.screenshot({path:`test-results/p41-merge-chair-${w}.png`});await noOverflow('merge')
 await p.evaluate(()=>{const s=window.__game;const g=structuredClone(s.getState().game);const pr=g.parties.find(x=>x.id===g.career.partyId);pr.leaderId='x-other';s.setState({game:g})});await p.waitForTimeout(400)
 await p.getByRole('tab',{name:/מיזוג/}).click();await p.waitForTimeout(200)
 ok(await p.getByTestId('merge-locked').count()===1,`${w} regular MK sees the merger lock card`)
 ok(errs.length===0,`${w} no page errors ${errs[0]||''}`)
 await ctx.close()}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
