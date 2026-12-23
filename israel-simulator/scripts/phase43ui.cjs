const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let f=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)f++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
 const noOv=async t=>ok(!(await p.evaluate(()=>{const d=document.documentElement;return d.scrollWidth>d.clientWidth+1})),`${w} ${t}: no horizontal overflow`)
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(800)
 // intro: 3 cards, skip/start
 ok(await p.getByTestId('intro').count()===1,`${w} first-play intro shows`)
 await p.screenshot({path:`test-results/p43-intro-${w}.png`})
 const nb=await p.getByTestId('intro-next').boundingBox();ok(nb.height>=44,`${w} intro button >=44px`)
 await p.getByTestId('intro-next').click();await p.getByTestId('intro-next').click();ok((await p.getByTestId('intro-next').innerText())==='התחל',`${w} third card says התחל`);await p.getByTestId('intro-next').click();await p.waitForTimeout(300)
 ok(await p.getByTestId('intro').count()===0,`${w} intro closed`)
 if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(300)
 await p.evaluate(()=>{location.hash='#/month'});await p.waitForTimeout(800)
 await p.reload();await p.waitForTimeout(1500);if(await p.getByTestId('ceremony-skip').count())await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 ok(await p.getByTestId('intro').count()===0,`${w} intro does not return after reload`)
 // missions + what-now
 await p.evaluate(()=>{location.hash='#/month'});await p.waitForTimeout(600)
 ok(await p.getByTestId('starter-missions').count()===1,`${w} starter missions tracker shows`)
 ok(await p.getByTestId('mission-talk').count()===0,`${w} tracker collapsed by default`);await p.getByTestId('missions-toggle').click();ok(await p.getByTestId('mission-talk').count()===1,`${w} tracker expands`);await p.getByTestId('missions-toggle').click()
 await p.evaluate(()=>{const s=window.__game;const g=structuredClone(s.getState().game);g.career61.funds=3;s.setState({game:g})});await p.waitForTimeout(400)
 ok(await p.getByTestId('what-now').count()===1,`${w} "מה עכשיו" card shows`)
 const recs=await p.locator('[data-testid^=rec-]').count();ok(recs>=1&&recs<=2,`${w} ${recs} recommendations`)
 const rb=await p.locator('[data-testid^=rec-]').first().boundingBox();ok(rb.height>=44,`${w} recommendation is a >=44px target`)
 await noOv('month')
 // a regular MK never sees PM-only minority controls
 await p.evaluate(()=>{const s=window.__game;const g=structuredClone(s.getState().game);g.government.coalitionPartyIds=g.government.coalitionPartyIds.slice(0,1);s.setState({game:g})});await p.waitForTimeout(400)
 ok(await p.getByTestId('minority-banner').count()===0&&await p.getByTestId('rec-coalition').count()===0,`${w} MK sees no minority banner or coalition rec`)
 await p.screenshot({path:`test-results/p43-month-${w}.png`})
 await p.evaluate(()=>{const s=window.__game;const g=structuredClone(s.getState().game);g.career61.funds=3;s.setState({game:g})});await p.waitForTimeout(300)
 await p.getByTestId('rec-funds').click();await p.waitForTimeout(500);ok((await p.evaluate(()=>location.hash)).includes('public'),`${w} tapping a recommendation navigates`)
 await p.evaluate(()=>{location.hash='#/month'});await p.waitForTimeout(400)
 // results sheet after a major decision
 await p.evaluate(()=>{const s=window.__game;const g=structuredClone(s.getState().game);const k=g.career61;const c=g.career;k.decision={id:'t1',triggerType:'journalist_pre_2000',senderType:'contact',senderId:'x',senderName:'בדיקה',senderRole:'עיתונאי',isRealPerson:false,contextReason:'בדיקה',title:'תגובה לפני 20:00',body:'x',payload:{contactId:'j-01'},choices:[{id:'comment',label:'תן תגובה',hint:'x',tone:'primary'},{id:'skip',label:'דלג',hint:'x'}]};s.setState({game:g})});await p.waitForTimeout(300)
 const ok2=await p.evaluate(()=>window.__game.getState().apply({type:'CAREER61_INBOX',choiceId:'comment'}));await p.waitForTimeout(600)
 console.log('apply result',ok2)
 const shown=await p.getByTestId('results-sheet').count();ok(shown===1,`${w} results sheet appears after a decision`)
 if(shown){const t=await p.getByTestId('results-sheet').innerText();ok(t.includes('למה'),`${w} results sheet has a why line`);const cb=await p.getByTestId('results-close').boundingBox();ok(cb.height>=44&&cb.width>=44,`${w} close >=44px`);await p.screenshot({path:`test-results/p43-results-${w}.png`})
  await p.getByTestId('results-close').click();await p.waitForTimeout(300);ok(await p.getByTestId('results-sheet').count()===0,`${w} results sheet dismisses`)}
 await noOv('after decision')
 // settings reset
 await p.evaluate(()=>{location.hash='#/settings'});await p.waitForTimeout(600)
 if(await p.getByTestId('reset-onboarding').count()){await p.getByTestId('reset-onboarding').click();ok(await p.evaluate(()=>localStorage.getItem('israel-intro-seen')===null),`${w} settings reset clears the intro flag`)}else ok(false,`${w} reset button exists`)
 ok(errs.length===0,`${w} no page errors ${errs[0]||''}`)
 await ctx.close()}
await b.close();console.log(f?`FAILED ${f}`:'ALL PASS');process.exit(f?1:0)})()
