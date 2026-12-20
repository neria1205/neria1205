const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u2B50\u2B55]/u
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>{console.log('ERR',e.message);fails++})
 const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3})
 await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 
 let found=false
 for(let i=0;i<40&&!found;i++){
  await p.getByTestId('end-month-bar').click({force:true});await p.waitForTimeout(150)
  const yes=p.getByRole('button',{name:'סיים חודש'});if(await yes.count())await yes.first().click();await p.waitForTimeout(500)
  await p.keyboard.press('Escape');await p.waitForTimeout(250)
  if(await p.getByTestId('decision-open').count()){await p.getByTestId('decision-open').click();await p.waitForTimeout(300);if(await p.getByTestId('dilemma-modal').count())found=true;else{await p.keyboard.press('Escape');await p.waitForTimeout(200)}}
 }
 ok(found,`${w} a no-win dilemma appeared within 40 months`)
 if(found){
  const opts=p.getByTestId('dilemma-option');ok(await opts.count()>=3,`${w} >=3 options`)
  const n=await opts.count();let bad=0,small=0;for(let i=0;i<n;i++){const o=opts.nth(i);if((await o.locator('span span').count())<2)bad++;if((await o.boundingBox()).height<56)small++}
  ok(bad===0,`${w} every option prints >=2 price chips`);ok(small===0,`${w} options >=56px`)
  await ovf('dilemma');ok(!EMO.test(await p.evaluate(()=>document.body.innerText)),`${w} no emoji`);await p.screenshot({path:`test-results/p25-dilemma-${w}.png`})
  const sheet=p.locator('[role=dialog]').last();ok((await sheet.evaluate(e=>getComputedStyle(e).backgroundColor))==='rgb(19, 28, 49)',`${w} sheet solid`)
  const ci=await opts.evaluateAll(a=>a.findIndex(e=>/שעון:/.test(e.innerText)));await opts.nth(ci>=0?ci:1).click();await p.waitForTimeout(400);ok(await p.getByTestId('dilemma-result').count()===1,`${w} result shown`)
  await p.getByTestId('dilemma-result').getByRole('button').click();await p.waitForTimeout(300)
  const cl=p.getByTestId('clocks');const has=await cl.count();console.log(w,'clock option available',ci>=0,'strip visible',has);ok(ci<0||has>0,`${w} clocks strip shows the new clock`)
  if(has){ok((await p.getByTestId('clock').first().boundingBox()).height>=44,`${w} clock rows >=44px`);await ovf('clocks');await p.screenshot({path:`test-results/p25-clocks-${w}.png`})}
  ok(await p.getByTestId('decision-open').count()===0,`${w} decision cleared`)
 }
 await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS');process.exit(fails?1:0)})()
