const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u2B50\u2B55]/u
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();p.on('pageerror',e=>{console.log('ERR',e.message);fails++})
 const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3})
 await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 await p.goto(U+'#/m-outside');await p.waitForTimeout(700)
 for(const [c,n] of [['mayor',25],['journalist',39],['donor',12],['business',12],['chair',10],['influencer',12]]){await p.getByTestId('crm-cat-'+c).click();await p.waitForTimeout(150);ok(await p.getByTestId('crm-card').count()===n,`${w} ${c}: ${n} cards`)}
 await p.getByTestId('crm-cat-mayor').click();await p.waitForTimeout(150)
 const tags=await p.getByTestId('crm-tag').allInnerTexts();ok(tags.every(t=>/דמות ציבורית · סאטירה/.test(t)),`${w} mayors tagged real+satire`)
 await p.getByTestId('crm-cat-donor').click();await p.waitForTimeout(150);ok((await p.getByTestId('crm-tag').allInnerTexts()).every(t=>/בדיוני/.test(t)),`${w} donors tagged fictional`)
 for(const [q,min] of [['ירושלים',1],['חדשות 12',1],['חיפה',1],['צצצק',0]]){await p.getByTestId('crm-cat-all').click().catch(()=>{});await p.getByTestId('crm-search').fill(q);await p.waitForTimeout(250);const n=await p.getByTestId('crm-card').count();ok(min?n>=min:await p.getByTestId('crm-empty').count()===1,`${w} search "${q}" → ${n}`)}
 await p.getByTestId('crm-search').fill('חולדאי');await p.waitForTimeout(250);await p.getByTestId('crm-open').first().click();await p.waitForTimeout(200)
 ok(/דמות סאטירית לצורכי סימולציה בלבד · אינה מייצגת את האדם האמיתי/.test(await p.getByTestId('crm-expanded').innerText()),`${w} satire footer on expanded real card`)
 await p.getByTestId('crm-dossier').click();await p.waitForTimeout(400)
 const dt=await p.locator('[role=dialog]').last().innerText();ok(/שיוך מפלגתי \(לא מאומת\)/.test(dt),`${w} dossier affinity unverified`);ok(await p.getByTestId('recruit-locked-real').count()===1,`${w} locked recruitment banner`)
 ok((await p.locator('[role=dialog]').last().evaluate(e=>getComputedStyle(e).backgroundColor))==='rgb(19, 28, 49)',`${w} sheet solid`);await ovf('dossier');await p.keyboard.press('Escape');await p.waitForTimeout(200)
 await p.getByTestId('crm-search-clear').click().catch(()=>{})
 // outlets
 await p.goto(U+'#/m-outside');await p.waitForTimeout(500)
 const orgTab=p.getByRole('tab',{name:/גופים/});if(await orgTab.count())await orgTab.first().click();else await p.getByText('גופים וארגונים').first().click();await p.waitForTimeout(300)
 ok(await p.getByTestId('outlet-card').count()===17,`${w} 17 outlet cards`)
 await p.getByTestId('outlet-show').first().click();await p.waitForTimeout(300);ok(await p.getByTestId('outlet-filter').count()===1,`${w} outlet filter active`);ok(await p.getByTestId('crm-card').count()>=1,`${w} outlet shows its journalists`)
 await ovf('outlets');ok(!EMO.test(await p.evaluate(()=>document.body.innerText)),`${w} no emoji`)
 await p.screenshot({path:`test-results/p24-${w}.png`});await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS');process.exit(fails?1:0)})()
