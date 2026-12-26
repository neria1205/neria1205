const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const p=await ctx.newPage()
const shot=async n=>{for(const [k,y] of [['1',0],['2',850],['3',1700]]){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(300);const h=await p.evaluate(()=>document.body.scrollHeight);if(y>0&&y>h-900)break;await p.screenshot({path:`test-results/pr-${n}-${k}.png`})}}
// career: locked office
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/parties');await p.waitForTimeout(900);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click();await p.waitForTimeout(600)
await shot('career')
// sandbox/architect: office open
const c2=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const q=await c2.newPage()
await q.goto(U+'#/home');await q.getByTestId('start-sandbox').click();await q.waitForTimeout(800);await q.goto(U+'#/parties');await q.waitForTimeout(900)
const s2=async n=>{for(const [k,y] of [['1',0],['2',850],['3',1700],['4',2550]]){await q.evaluate(y=>scrollTo(0,y),y);await q.waitForTimeout(300);const h=await q.evaluate(()=>document.body.scrollHeight);if(y>0&&y>h-900)break;await q.screenshot({path:`test-results/pr-${n}-${k}.png`})}}
await s2('profile')
await q.evaluate(()=>scrollTo(0,0));await q.getByRole('button',{name:/לשכת המפלגה, פיצול/}).click();await q.waitForTimeout(700);await s2('office')
await b.close()})()
