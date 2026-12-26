const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>{console.log('ERR',e.message);fails++})
 const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3})
 await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 await p.getByTestId('open-studio').scrollIntoViewIfNeeded();await p.getByTestId('open-studio').click();await p.waitForTimeout(600)
 ok(await p.getByTestId('chaos-drawer').count()===1,`${w} chaos drawer in architect hub`)
 await p.getByTestId('chaos-drawer').locator('summary').click();await p.waitForTimeout(200)
 for(const k of ['crisis','polls','leader','nemesis','swan']){const el=p.getByTestId('chaos-'+k);const bb=await el.boundingBox();ok(bb&&bb.height>=48&&bb.x>=0&&bb.x+bb.width<=w,`${w} chaos-${k} visible, >=48px (${bb&&Math.round(bb.height)})`)}
 await ovf('drawer');await p.screenshot({path:`test-results/p28-${w}.png`})
 const logN=async()=>p.evaluate(()=>document.body.innerText.length)
 for(const k of ['crisis','polls','leader','nemesis','swan']){await p.getByTestId('chaos-'+k).click();await p.waitForTimeout(400)}
 await p.waitForTimeout(300);ok(!(await p.getByTestId('chaos-nemesis').isDisabled())&&true,`${w} nemesis enabled in career`)
 await ovf('after chaos');await p.screenshot({path:`test-results/p28b-${w}.png`})
 await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS');process.exit(fails?1:0)})()
