const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let f=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)f++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true;localStorage.setItem('israel-intro-seen','1')});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
 const noOv=async t=>ok(!(await p.evaluate(()=>{const d=document.documentElement;return d.scrollWidth>d.clientWidth+1})),`${w} ${t}: no horizontal overflow`)
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 const who=await p.evaluate(()=>{const g=window.__game.getState().game;const m=g.members.find(x=>x.currentPartyId!==g.career.partyId&&x.status==='active');return {id:m.id,name:m.fullName}})
 await p.evaluate(()=>{location.hash='#/chat'});await p.waitForTimeout(500)
 await p.getByPlaceholder('חפשו שם או טקסט משיחה').fill(who.name.split(' ')[0]);await p.waitForTimeout(300)
 await p.locator('ul button',{hasText:who.name}).first().click();await p.waitForTimeout(500)
 ok(await p.getByTestId('opinion-card').count()===1,`${w} opinion card on the thread`)
 const tb=await p.getByTestId('opinion-toggle').boundingBox();ok(tb.height>=44,`${w} opinion toggle >=44px`)
 await p.getByTestId('opinion-toggle').click();ok(await p.getByTestId('opinion-lines').locator('li').count()>=1,`${w} opinion lists reasons`)
 // reply uses the party stance (offline template)
 await p.getByLabel('הודעה').fill('מה דעתך על הכלכלה והמסים?');await p.getByRole('button',{name:'שלח'}).click();await p.waitForTimeout(900)
 const r1=await p.locator('[data-role=char]').last().innerText();ok(r1.length>20,`${w} template reply: ${r1.slice(0,50)}`)
 // promise
 await p.getByLabel('הודעה').fill('אני מבטיח שלא אעלה מסים');await p.getByRole('button',{name:'שלח'}).click();await p.waitForTimeout(900)
 ok(await p.getByTestId('promise-pending').count()>=1,`${w} pending promise listed`)
 await p.screenshot({path:`test-results/p44-chat-${w}.png`})
 await noOv('chat')
 // break it via a real national action record + monthly tick
 const broke=await p.evaluate(()=>{const s=window.__game;const g=structuredClone(s.getState().game);g.promiseActs=[{month:g.career61.month,key:'taxRise'}];s.setState({game:g});return true});await p.waitForTimeout(200)
 await p.evaluate(()=>{location.hash='#/month'});await p.waitForTimeout(500)
 await p.evaluate(()=>window.__game.getState().apply({type:'CAREER61_END_MONTH'}));await p.waitForTimeout(1200)
 const st=await p.evaluate(()=>window.__game.getState().game.promises?.map(x=>x.status))
 console.log('promise statuses',JSON.stringify(st))
 ok(st&&st[0]==='broken',`${w} the monthly tick breaks the promise after a tax rise`)
 await p.evaluate(()=>{location.hash='#/chat'});await p.waitForTimeout(500)
 if(await p.getByTestId('opinion-toggle').count()){const o=await p.getByTestId('opinion-toggle').getAttribute('aria-expanded');if(o!=='true')await p.getByTestId('opinion-toggle').click();ok(await p.getByTestId('promise-broken').count()>=1,`${w} broken promise shows in the chat`);ok((await p.getByTestId('opinion-lines').innerText()).includes('הפרת'),`${w} opinion mentions the broken promise`)}
 await p.screenshot({path:`test-results/p44-broken-${w}.png`});await noOv('after tick')
 ok(errs.length===0,`${w} no page errors ${errs[0]||''}`)
 await ctx.close()}
await b.close();console.log(f?`FAILED ${f}`:'ALL PASS');process.exit(f?1:0)})()
