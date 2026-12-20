const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:412,height:915},deviceScaleFactor:2,hasTouch:true,isMobile:true,locale:'he-IL'})).newPage()
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/m-knesset');await p.waitForTimeout(800);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
const shots=[['m-knesset','kn-1-plenum'],['knesset','kn-2-knesset'],['coalition','kn-3-coalition'],['opposition','kn-4-opposition'],['m-bills','kn-5-bills'],['m-committees','kn-6-committees'],['m-lobby','kn-7-lobby']]
for(const [r,n] of shots){await p.goto(U+'#/'+r);await p.waitForTimeout(800);await p.screenshot({path:`test-results/${n}.png`});const h=await p.evaluate(()=>document.documentElement.scrollHeight);console.log(n,h)}
await b.close()})()
