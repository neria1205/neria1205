const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u2B50\u2B55]/u
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>{console.log('ERR',e.message);fails++})
 const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3})
 await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 await p.goto(U+'#/m-staff');await p.waitForTimeout(700)
 ok(await p.getByTestId('delegation').count()===1,`${w} delegation panel`)
 for(const d of ['field','committee','desk'])ok(await p.getByTestId('deleg-'+d).count()===1,`${w} ${d} card`)
 ok(await p.getByTestId('deleg-desk-why').count()===1&&await p.getByTestId('deleg-committee-why').count()===1,`${w} unavailable domains explain why`)
 const radios=p.getByTestId('deleg-field').getByRole('radio');ok(await radios.count()===4,`${w} 4 stances`);let small=0;for(let i=0;i<4;i++)if((await radios.nth(i).boundingBox()).height<44)small++;ok(small===0,`${w} stance buttons >=44px`)
 await p.getByTestId('deleg-field-balanced').click();await p.waitForTimeout(250)
 ok((await p.getByTestId('deleg-field').getAttribute('data-stance'))==='balanced',`${w} balanced selected`);ok(/סיכון חיכוך/.test(await p.getByTestId('deleg-field-cost').innerText()),`${w} cost line printed`)
 await ovf('staff');ok(!EMO.test(await p.evaluate(()=>document.body.innerText)),`${w} no emoji`);await p.screenshot({path:`test-results/p26-${w}.png`})
 await p.goto(U+'#month');await p.waitForTimeout(500)
 await p.getByTestId('end-month-bar').click({force:true});await p.waitForTimeout(200);const yes=p.getByRole('button',{name:'סיים חודש'});if(await yes.count())await yes.first().click();await p.waitForTimeout(700)
 await p.getByTestId('edition-details').locator('summary').click();await p.waitForTimeout(400);const rep=await p.locator('[role=dialog]').last().innerText();if(!/מה עשו/.test(rep))console.log(rep.slice(0,400));ok(/מה עשו העוזרים/.test(rep)&&/שטח \(מאוזן\)/.test(rep),`${w} month report lists what the staff did`)
 await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS');process.exit(fails?1:0)})()
