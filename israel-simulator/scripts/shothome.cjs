const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const out='test-results/home';require('fs').mkdirSync(out,{recursive:true})
const ctx=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const p=await ctx.newPage()
const shot=async(n,full=true)=>{await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(350);await p.screenshot({path:`${out}/${n}.png`,fullPage:full})}
await p.goto(U+'#/home');await p.waitForTimeout(900);await shot('1-home')
await p.getByTestId('start-career').click();await p.waitForTimeout(500);await shot('2-setup-mk')
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await shot('3-setup-filled')
const radio=p.getByRole('radio',{name:/לשחק ח"כ אמיתי/});await radio.click();await p.waitForTimeout(300);await shot('4-setup-real')
await p.getByTestId('real-mk-search').fill('איזנקוט');await p.waitForTimeout(400);await shot('5-real-search')
await p.getByTestId('real-mk-card').first().click();await p.waitForTimeout(300);await shot('6-real-selected')
await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.waitForTimeout(500);await shot('7-ceremony',false)
await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(500);await shot('8-ceremony-2',false)
if(await p.getByTestId('ceremony-skip').count())await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(900);await shot('9-first-screen',false)
if(await p.getByTestId('spot-dismiss').count()){await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(500)}
await shot('10-month')
await b.close()})()
