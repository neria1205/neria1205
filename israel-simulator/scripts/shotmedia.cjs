const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const p=await ctx.newPage()
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/news');await p.waitForTimeout(900);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(500)
const shots=async(n)=>{const H=await p.evaluate(()=>document.documentElement.scrollHeight);console.log(n,'H',H);let i=1;for(let y=0;y<H-100&&i<=3;y+=780){await p.evaluate(v=>scrollTo(0,v),y);await p.waitForTimeout(350);await p.screenshot({path:`test-results/md-${n}-${i++}.png`})}await p.evaluate(()=>scrollTo(0,0))}
await shots('news')
await p.getByTestId('news-tab-media').click();await p.waitForTimeout(600)
for(const t of ['news','outlets','public','polls']){await p.getByTestId('mtab-'+t).click();await p.waitForTimeout(700);await shots('m-'+t)}
await p.getByTestId('news-tab-chron').click();await p.waitForTimeout(700);await shots('chron')
await b.close()})()
