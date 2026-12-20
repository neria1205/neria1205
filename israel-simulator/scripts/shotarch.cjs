const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:412,height:915},deviceScaleFactor:2,hasTouch:true,isMobile:true,locale:'he-IL'})).newPage()
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(300);if(await p.getByTestId('ceremony-skip').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/more');await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
await p.getByTestId('arch-toggle').click();await p.waitForTimeout(900)
const R=['architect','nation','economy','security','politicians','politics','storylines','legislation','parties','government','elections','commands','knesset','coalition','opposition','overview','history','media','settings','more']
for(const r of R){await p.goto(U+'#/'+r);await p.waitForTimeout(900);await p.screenshot({path:`test-results/arch-${r}.png`});const h=await p.evaluate(()=>[document.documentElement.scrollHeight,document.documentElement.scrollWidth>document.documentElement.clientWidth+1]);console.log(r,h.join(' '))}
await b.close()})()
