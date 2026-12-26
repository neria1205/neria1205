const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const out='test-results/desk'+(process.env.W?'-'+process.env.W:'');require('fs').mkdirSync(out,{recursive:true})
for(const mode of ['mk','pm']){
const ctx=await b.newContext({viewport:{width:+(process.env.W||412),height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const p=await ctx.newPage()
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
if(mode==='mk'){await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3})}
else{await p.getByRole('radio',{name:/לשחק ח"כ אמיתי/}).click();await p.getByTestId('real-mk-search').fill('איזנקוט');await p.waitForTimeout(300);await p.getByTestId('real-mk-card').first().click()}
await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(300);if(await p.getByTestId('ceremony-skip').count())await p.getByTestId('ceremony-skip').click()
await p.goto(U+'#/government');await p.waitForTimeout(800);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
const shot=async n=>{await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(250);await p.screenshot({path:`${out}/${mode}-${n}.png`,fullPage:true})}
if(mode==='mk'){await p.screenshot({path:`${out}/mk-hub.png`});await p.getByTestId('tile-desk').click().catch(()=>p.getByTestId('how-portfolio').click());await p.waitForTimeout(400);await shot('locked')}
else{await p.getByTestId('tile-desk').click();await p.waitForTimeout(500)
 const pick=async t=>{await p.getByTestId('mdesk-pill').filter({hasText:t}).first().click();await p.waitForTimeout(250)}
 await shot('1-pm');await pick('האוצר');await shot('2-finance');await pick('ביטחון פנים');await shot('3-police')
 await pick('התחבורה');await shot('4-transport');await pick('החינוך');await shot('5-education');await pick('החוץ');await shot('6-foreign')
 await pick('ביטחון פנים');await p.getByTestId('lever-card').filter({hasText:'גיוס שוטרים'}).click();await p.waitForTimeout(400);await shot('7-police-after-lever')
}
await ctx.close()}
await b.close()})()
