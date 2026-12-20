const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const p=await ctx.newPage()
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/government');await p.waitForTimeout(1000);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(600)
const shots=async(n)=>{const H=await p.evaluate(()=>document.documentElement.scrollHeight);console.log(n,'H',H);let i=1;for(let y=0;y<H-100&&i<=3;y+=780){await p.evaluate(v=>scrollTo(0,v),y);await p.waitForTimeout(350);await p.screenshot({path:`test-results/gv-${n}-${i++}.png`})}await p.evaluate(()=>scrollTo(0,0))}
await shots('hub')
for(const [tid,n] of [['tile-desk','desk'],['tile-custom','custom'],['tile-actions','actions'],['tile-partners','partners'],['tile-foreign','foreign'],['tile-cabinet','cabinet'],['tile-brew','brew'],['tile-press','press']]){
  if(await p.getByTestId('gov-back').count())await p.getByTestId('gov-back').click();else await p.goto(U+'#/government');await p.waitForTimeout(700);const t=p.getByTestId(tid);if(!(await t.count())){console.log('missing',tid);continue}
  await t.click();await p.waitForTimeout(800);await shots(n)}
await b.close()})()
