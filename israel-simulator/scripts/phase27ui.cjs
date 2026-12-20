const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>{console.log('ERR',e.message);fails++})
 await p.addInitScript(()=>{window.__au={ctx:0,osc:0,noise:0};const A=window.AudioContext;window.AudioContext=class extends A{constructor(){super();window.__au.ctx++}createOscillator(){window.__au.osc++;return super.createOscillator()}createBufferSource(){window.__au.noise++;return super.createBufferSource()}}})
 const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3})
 await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 ok((await p.evaluate(()=>window.__au.ctx))===0,`${w} no audio context before the user enables sounds`)
 await p.goto(U+'#/settings');await p.waitForTimeout(600)
 const tg=p.getByTestId('sfx-toggle');ok(await tg.count()===1,`${w} sfx toggle in settings`);ok(!(await tg.isChecked()),`${w} off by default`)
 const bb=await tg.boundingBox();const lab=await tg.locator('xpath=ancestor::label').boundingBox();ok(lab.height>=44,`${w} toggle row >=44px`)
 await tg.check();await p.waitForTimeout(500)
 ok(await p.evaluate(()=>localStorage.getItem('sfx'))==='1',`${w} preference stored on device`)
 const au=await p.evaluate(()=>window.__au);ok(au.ctx===1&&au.osc>=2,`${w} instant feedback tone synthesized via Web Audio (${JSON.stringify(au)})`)
 await tg.uncheck();await p.waitForTimeout(200);const o2=await p.evaluate(()=>window.__au.osc);await p.getByTestId('haptics-toggle').count();ok(await p.evaluate(()=>localStorage.getItem('sfx'))==='0',`${w} off again`)
 await ovf('settings');await p.screenshot({path:`test-results/p27-${w}.png`})
 // reduced motion: no seat flip / alert animation
 await p.emulateMedia({reducedMotion:'reduce'})
 const anim=await p.evaluate(()=>{const d=document.createElement('div');d.className='seat-flip alert-in';document.body.appendChild(d);const a=getComputedStyle(d).animationName;d.remove();return a});ok(anim==='none',`${w} reduced motion disables seat-flip/alert-in (${anim})`)
 await p.emulateMedia({reducedMotion:'no-preference'})
 const anim2=await p.evaluate(()=>{const d=document.createElement('div');d.className='seat-flip';document.body.appendChild(d);const a=getComputedStyle(d).animationName;d.remove();return a});ok(anim2==='seat-flip',`${w} seat-flip animates normally (${anim2})`)
 await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS');process.exit(fails?1:0)})()
