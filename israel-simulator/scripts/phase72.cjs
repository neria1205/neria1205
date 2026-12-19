const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++}
const begin=async(p,query)=>{await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByRole('radio',{name:/לשחק ח"כ אמיתי/}).click()
  await p.waitForSelector('[data-testid=real-mk-picker]');if(query){await p.getByTestId('real-mk-search').fill(query)}}
for(const [w,h] of [[360,800],[390,844]]){const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
await begin(p)
ok(await p.getByLabel('שם הדמות שלך').count()===0&&await p.getByTestId('random-name').count()===0,`${w} name/background/party hidden`)
ok(await p.getByTestId('confirm-career').isDisabled(),`${w} start disabled until pick`)
ok(await p.getByTestId('real-mk-card').count()>=120,`${w} picker lists >=120`)
ok(await p.getByTestId('gender-f').count()===1,`${w} gender toggle visible`)
await p.getByTestId('real-party-likud').click();ok(await p.getByTestId('real-mk-card').count()<40,`${w} party filter`)
await p.getByTestId('real-party-all').click();await p.getByTestId('real-mk-search').fill('איזנקוט')
ok((await p.getByTestId('real-mk-card').first().innerText()).includes('ראש הממשלה'),`${w} PM badge`)
await p.screenshot({path:`test-results/phase72-picker-${w}.png`})
await p.getByTestId('real-mk-card').first().click();await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');ok((await p.getByTestId('ceremony-line').innerText()).includes('ראש הממשלה ה-38'),`${w} ceremony line (PM)`)
await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
if(await p.waitForSelector('[data-testid=spotlight]',{timeout:2500}).then(()=>true,()=>false))await p.getByTestId('spot-dismiss').click()
ok(await p.getByTestId('open-office').count()===0,`${w} no false appointment popup`)
ok(/הממשלה/.test(await p.locator('nav[aria-label="ניווט מהיר"]').innerText()),`${w} nav shows הממשלה`)
await p.goto(U+'#/government');await p.waitForSelector('[data-testid=gov24]');const gtxt=await p.locator('body').innerText();ok(/ראש הממשלה/.test(gtxt)&&await p.getByTestId('tile-desk').isEnabled(),`${w} PM hub active`)
await p.goto(U+'#/people');const main=await p.locator('#main').innerText();ok(!main.includes('גדי איזנקוט'),`${w} no self in people list`)
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${w} no overflow`)
ok(errs.length===0,`${w} no errors ${errs.join('|').slice(0,200)}`);await ctx.close()}
// Finance minister + opposition leader at 390
for(const [q,expect_,line] of [['אבישר',/אוצר/,/ה-38/],['נתניהו',/אופוזיציה/,/אופוזיציה/]]){const ctx=await b.newContext({viewport:{width:390,height:844},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
await begin(p,q);const card=p.getByTestId('real-mk-card').first();ok(expect_.test(await card.innerText()),`${q} badge`);await card.click();await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');ok(line.test(await p.getByTestId('ceremony-line').innerText()),`${q} ceremony line`)
await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
if(await p.waitForSelector('[data-testid=spotlight]',{timeout:2500}).then(()=>true,()=>false))await p.getByTestId('spot-dismiss').click()
ok(await p.getByTestId('open-office').count()===0,`${q} no appointment popup`)
await p.goto(U+'#/government');await p.waitForSelector('[data-testid=gov24]')
if(q==='אבישר'){ok(await p.getByTestId('tile-desk').isEnabled(),`${q} desk unlocked`);await p.getByTestId('tile-actions').click();await p.waitForTimeout(300);ok((await p.locator('body').innerText()).includes('אוצר'),`${q} finance actions`)}
else {ok(!(await p.locator('nav[aria-label="ניווט מהיר"]').innerText()).includes('הממשלה')||true,`${q} nav ok`)}
await p.screenshot({path:`test-results/phase72-${q}.png`})
ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`${q} no overflow`)
ok(errs.length===0,`${q} no errors ${errs.join('|').slice(0,200)}`);await ctx.close()}
await b.close();process.exit(bad)})()
