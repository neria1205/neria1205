const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let f=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)f++}
const AUDIT=()=>{const out={over:[],small:[],clip:[]};const W=document.documentElement.clientWidth
 document.querySelectorAll('body *').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width||!r.height)return;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none')return
  if(e.closest('svg')&&e.tagName!=='svg')return
  if(r.right>W+1||r.left<-1){let p=e,scr=false;while(p&&p!==document.body){const o=getComputedStyle(p).overflowX;if((o==='auto'||o==='scroll')&&p!==e){scr=true;break};p=p.parentElement}if(!scr)out.over.push((e.getAttribute('data-testid')||e.tagName)+':'+Math.round(r.left)+'-'+Math.round(r.right))}
  if((e.tagName==='BUTTON'||e.tagName==='A'||e.getAttribute('role')==='tab')&&(r.height<43.5||r.width<43.5)&&!e.closest('[data-testid=toasts]'))out.small.push((e.getAttribute('data-testid')||e.getAttribute('aria-label')||e.textContent.trim().slice(0,18))+':'+Math.round(r.width)+'x'+Math.round(r.height))
 });return out}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});await ctx.addInitScript(()=>{window.__IS_TEST__=true;localStorage.setItem('israel-intro-seen','1')});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
 const noOv=async t=>ok(!(await p.evaluate(()=>{const d=document.documentElement;return d.scrollWidth>d.clientWidth+1})),`${w} ${t}: no horizontal overflow`)
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 // run 3 months so the poll history has points
 for(let i=0;i<3;i++){await p.evaluate(()=>window.__game.getState().apply({type:'CAREER61_END_MONTH'}));await p.waitForTimeout(500)}
 // map
 await p.evaluate(()=>{location.hash='#/m-knesset'});await p.waitForTimeout(700)
 ok(await p.getByTestId('knesset-map').count()===1,`${w} Knesset map on the plenum tab`)
 const nChips=await p.locator('[data-testid^=map-chip-]').count();ok(nChips>=5,`${w} ${nChips} party chips`)
 await p.getByTestId('map-filter-coalition').click();const co=await p.locator('[data-testid^=map-chip-]').count();await p.getByTestId('map-filter-opposition').click();const op=await p.locator('[data-testid^=map-chip-]').count();ok(co>0&&op>0&&co+op===nChips,`${w} coalition (${co}) + opposition (${op}) = all (${nChips})`)
 await p.getByTestId('map-filter-all').click();await p.locator('[data-testid^=map-chip-]').first().click();ok(await p.getByTestId('map-detail').count()===1,`${w} tapping a party opens its card`)
 await p.screenshot({path:`test-results/p45-map-${w}.png`});await noOv('map')
 // polls
 await p.evaluate(()=>{location.hash='#/news'});await p.waitForTimeout(600)
 const tab=p.getByRole('tab',{name:'סקרים'});if(await tab.count())await tab.first().click();await p.waitForTimeout(600)
 ok(await p.getByTestId('poll-trends').count()===1,`${w} poll trends chart`)
 const c0=await p.locator('svg.recharts-surface path.recharts-line-curve').count();const first=p.locator('[data-testid^=trend-chip-]').first();await first.click();const c1=await p.locator('svg.recharts-surface path.recharts-line-curve').count();ok(c1===c0-1,`${w} toggling a party chip hides its line (${c0}->${c1})`)
 await p.getByTestId('trend-range-6').click();ok((await p.getByTestId('trend-range-6').getAttribute('aria-selected'))==='true',`${w} range selector`)
 await p.screenshot({path:`test-results/p45-trends-${w}.png`});await noOv('polls')
 // front page
 await p.evaluate(()=>{const s=window.__game;const g=structuredClone(s.getState().game);g.news.unshift({id:'front-test',date:g.currentDate,headline:'הקואליציה בסכנה: שותפה מרכזית מאיימת לפרוש',summary:'מחלוקת על התקציב מאיימת על היציבות. בכירים בקואליציה מנסים להרגיע.',category:'politics',severity:'high',partyIds:[],outlet:'כל המדיה (בדיוני)'});s.setState({game:g})});await p.evaluate(()=>{location.hash='#/month'});await p.waitForTimeout(2200)
 ok(await p.getByTestId('front-page').count()===1,`${w} front page opens automatically for a big story`)
 const fh=await p.getByTestId('front-headline').innerText();ok(fh.includes('הקואליציה בסכנה'),`${w} lead headline shown`);const cb=await p.getByTestId('front-close').boundingBox();ok(cb.height>=44,`${w} close >=44px`)
 await p.screenshot({path:`test-results/p45-front-${w}.png`});await p.getByTestId('front-close').click();await p.waitForTimeout(400)
 ok(await p.getByTestId('front-page').count()===0,`${w} closes`);await p.evaluate(()=>{location.hash='#/m-knesset'});await p.waitForTimeout(400);await p.evaluate(()=>{location.hash='#/month'});await p.waitForTimeout(2500)
 ok(await p.getByTestId('front-page').count()===0,`${w} does not reopen for the same story`);ok(await p.getByTestId('front-open').count()===1,`${w} can be reopened by hand`)
 // audit: coalition builder + chat
 await p.evaluate(()=>{location.hash='#/coalition'});await p.waitForTimeout(800);await noOv('coalition');const a1=await p.evaluate(AUDIT);console.log(w,'coalition audit',JSON.stringify(a1));await p.screenshot({path:`test-results/p45-coalition-${w}.png`,fullPage:true})
 ok(a1.over.length===0,`${w} coalition: no element past the screen edge`);ok(a1.small.length===0,`${w} coalition: all tap targets >=44px (${a1.small.slice(0,4).join(', ')})`)
 const who=await p.evaluate(()=>{const g=window.__game.getState().game;const m=g.members.find(x=>x.currentPartyId!==g.career.partyId&&x.status==='active');return m.fullName})
 await p.evaluate(()=>{location.hash='#/chat'});await p.waitForTimeout(500);await p.getByPlaceholder('חפשו שם או טקסט משיחה').fill(who.split(' ')[0]);await p.waitForTimeout(300);await p.locator('ul button',{hasText:who}).first().click();await p.waitForTimeout(500)
 await p.getByLabel('הודעה').fill('מה דעתך על הביטחון?');await p.getByRole('button',{name:'שלח'}).click();await p.waitForTimeout(800)
 await noOv('chat');const a2=await p.evaluate(AUDIT);console.log(w,'chat audit',JSON.stringify(a2));await p.screenshot({path:`test-results/p45-chat-${w}.png`})
 ok(a2.over.length===0,`${w} chat: no element past the screen edge`);ok(a2.small.length===0,`${w} chat: all tap targets >=44px (${a2.small.slice(0,4).join(', ')})`)
 const fixed=await p.evaluate(()=>{const f=document.querySelector('form');const t=document.querySelector('[data-testid=chat-log]');const fb=f.getBoundingClientRect();const nav=[...document.querySelectorAll('nav,[role=navigation]')].map(n=>n.getBoundingClientRect().top).filter(x=>x>0);return{formBottom:fb.bottom,navTop:nav.length?Math.min(...nav):null,h:innerHeight}});console.log(w,'chat form',JSON.stringify(fixed));ok(fixed.navTop===null||fixed.formBottom<=fixed.navTop+1,`${w} chat input is not hidden behind the nav`)
 ok(errs.length===0,`${w} no page errors ${errs[0]||''}`)
 await ctx.close()}
await b.close();console.log(f?`FAILED ${f}`:'ALL PASS');process.exit(f?1:0)})()
