const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const p=await ctx.newPage()
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/map');await p.waitForTimeout(900);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(600)
const shots=async(n)=>{const H=await p.evaluate(()=>document.documentElement.scrollHeight);console.log(n,'H',H);let i=1;for(let y=0;y<H-100&&i<=3;y+=780){await p.evaluate(v=>scrollTo(0,v),y);await p.waitForTimeout(350);await p.screenshot({path:`test-results/mp-${n}-${i++}.png`})}await p.evaluate(()=>scrollTo(0,0))}
await shots('lead')
await p.getByTestId('region-north').click();await p.waitForTimeout(300);await shots('lead-north')
await p.getByTestId('layer-mine').click();await p.waitForTimeout(400);await shots('mine')
await p.getByTestId('layer-near').click();await p.waitForTimeout(400);await shots('near')
await p.getByTestId('layer-lead').click();if(await p.getByTestId('news-pin').count()){await p.getByTestId('news-pin').first().click({force:true});await p.waitForTimeout(300);await p.screenshot({path:'test-results/mp-pin.png'})}
await b.close()})()
