const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){for(const mode of ['mk','pm']){
const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
const T=`${w} ${mode}`;const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${T} ${n}: no overflow`)
const shot=n=>p.screenshot({path:`test-results/p20-${mode}-${n}-${w}.png`})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
if(mode==='mk'){await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3})}
else{await p.getByRole('radio',{name:/לשחק ח"כ אמיתי/}).click();await p.getByTestId('real-mk-search').fill('איזנקוט');await p.waitForTimeout(300);await p.getByTestId('real-mk-card').first().click()}
await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(300);if(await p.getByTestId('ceremony-skip').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/government');await p.waitForTimeout(800);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
await p.getByTestId('tile-desk').click();await p.waitForTimeout(400)
if(mode==='mk'){ok(await p.getByTestId('mk-locked').count()===1&&await p.getByTestId('mdesk').count()===0&&(await p.getByTestId('portfolio-path').locator('li').count())===3,`${T} locked state: 3 steps, no desk`);ok(await p.getByTestId('to-coalition').count()===1&&await p.getByTestId('to-camp').count()===1,`${T} two CTAs`);await ovf('locked');await shot('locked')}
else{
 ok(await p.getByTestId('mdesk-switch').count()===1&&/מתוך 2\d/.test(await p.getByTestId('switch-count').innerText()),`${T} PM ministry switcher with X מתוך N`);ok(await p.getByTestId('own-dot').count()>=1,`${T} own-ministry dot`)
 ok(await p.getByTestId('mdesk-onboarding').count()===1,`${T} onboarding shown`);await p.getByTestId('onboarding-ok').click();ok(await p.getByTestId('mdesk-onboarding').count()===0,`${T} onboarding dismissed`)
 const sw=await p.getByTestId('mdesk-switch').locator('[role=tablist]').evaluate(e=>e.scrollWidth>e.clientWidth);ok(sw,`${T} switcher scrolls`)
 ok(await p.getByTestId('mdesk-hero').count()===1&&(await p.getByTestId('mdesk-budget').innerText()).includes('תקציב:')&&(await p.getByTestId('mdesk-budget').innerText()).includes('נק׳')&&!(await p.getByTestId('mdesk-budget').innerText()).includes("'")&&(await p.getByTestId('mdesk-score').innerText()).includes('ציון:'),`${T} hero with budget + score pills`)
 const names=[['ראש הממשלה',6],['האוצר',6],['ביטחון פנים',4],['התחבורה',4],['החינוך',4],['החוץ',4],['הבריאות',4],['התרבות',4]]
 for(const [n,c] of names){await p.getByTestId('mdesk-pill').filter({hasText:n}).first().click();await p.waitForTimeout(150);ok(await p.getByTestId('kpi-tile').count()===c,`${T} ${n}: ${c} KPI tiles (even grid)`);await ovf(n)
  if(n==='האוצר'){const t=await p.getByTestId('kpi-grid').innerText();ok(/AA|A\+|A-|BBB|A\b/.test(t),`${T} credit rating shown`);ok(await p.getByTestId('kpi-tile').filter({hasText:'דירוג'}).locator('b').getAttribute('dir')==='ltr',`${T} rating is dir=ltr`);ok(await p.getByTestId('lever-card').count()+await p.getByTestId('lever-locked').count()===9,`${T} finance has 9 levers`)}}
 await p.getByTestId('mdesk-pill').filter({hasText:'החינוך'}).first().click();await p.waitForTimeout(200)
 ok(await p.getByTestId('lever-locked').count()>=1&&(await p.getByTestId('lever-hint').first().innerText()).includes('חסרים')&&(await p.getByTestId('lever-hint').first().innerText()).includes('זמין בעוד'),`${T} locked lever shows missing points + wait`)
 ok(await p.getByTestId('lever-card').first().locator('[data-testid=lever-timing]').count()===1,`${T} lever metadata split into effects + timing rows`)
 ok(await p.getByTestId('kpi-tile').filter({has:p.getByTestId('kpi-critical')}).count()<=1,`${T} at most one critical tile`)
 await shot('edu')
 await p.getByTestId('mdesk-pill').filter({hasText:'ביטחון פנים'}).first().click();await p.waitForTimeout(200)
 const b0=Number((await p.getByTestId('mdesk-budget').innerText()).match(/\d+/)[0])
 await p.getByTestId('lever-card').filter({hasText:'גיוס שוטרים'}).click();await p.waitForTimeout(300)
 const b1=Number((await p.getByTestId('mdesk-budget').innerText()).match(/\d+/)[0]);ok(b1<b0,`${T} lever spends budget ${b0}->${b1}`)
 ok(await p.getByTestId('pipe-item').filter({hasText:'גיוס שוטרים'}).count()>=1&&await p.getByTestId('kpi-pipe').count()>=1&&await p.getByTestId('pipe-impacts').count()>=1,`${T} pipeline card + impact chips + KPI badge`)
 const wraps=await p.evaluate(()=>[...document.querySelectorAll('[data-testid=mdesk] .whitespace-nowrap:not([role=tab])')].filter(e=>e.getBoundingClientRect().height>34).length);ok(wraps===0,`${T} no wrapped pills`)
 await ovf('police');await shot('police')
 const last=await p.evaluate(()=>{const e=document.querySelector('[data-testid=mdesk]');const r=e.getBoundingClientRect();return [r.bottom,document.documentElement.scrollHeight]});ok(last[1]-last[0]>=80,`${T} bottom clearance (pb-24) ${Math.round(last[1]-last[0])}px`)
 const txt=await p.getByTestId('mdesk').innerText();ok(!/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(txt.replace(/[↑↓▲▼]/g,'')),`${T} no emoji`)
}
ok(errs.length===0,`${T} no page errors ${errs.join('|')}`);await ctx.close()}}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL PASS');process.exit(fails?1:0)})()
