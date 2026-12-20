const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const q=await c.newPage()
await q.goto(U+'#/home');await q.getByTestId('start-career').click()
await q.getByRole('radio',{name:/לשחק ח"כ אמיתי/}).click();await q.getByTestId('real-mk-search').fill('נתניהו');await q.waitForTimeout(300);await q.getByTestId('real-mk-card').first().click()
await q.getByTestId('confirm-career').click();await q.waitForSelector('[data-testid=ceremony]');await q.getByTestId('ceremony-skip').click();if(await q.getByTestId('ceremony').count())await q.getByTestId('ceremony-skip').click()
await q.goto(U+'#/parties');await q.waitForTimeout(900);if(await q.getByTestId('spot-dismiss').count())await q.getByTestId('spot-dismiss').click();await q.waitForTimeout(600)
const frames=async n=>{let i=1;for(let y=0;y<5000;y+=800){await q.evaluate(y=>scrollTo(0,y),y);await q.waitForTimeout(250);const h=await q.evaluate(()=>document.body.scrollHeight);if(y>0&&y>h-850)break;await q.screenshot({path:`test-results/pc-${n}-${i++}.png`})}await q.evaluate(()=>scrollTo(0,0))}
await frames('profile')
console.log('office disabled?',await q.getByRole('button',{name:/לשכת המפלגה/}).first().isDisabled(), 'edit disabled?',await q.getByRole('button',{name:/עריכה|עריכת/}).first().isDisabled().catch(()=>'n/a'))
await q.getByRole('button',{name:/עריכה/}).first().click().catch(()=>{});await q.waitForTimeout(600);await q.screenshot({path:'test-results/pc-edit-1.png'})
const m=q.locator('[role=dialog]');if(await m.count()){await m.evaluate(e=>{const s=e.querySelector('.overflow-y-auto')||e;s.scrollTo(0,9999)});await q.waitForTimeout(300);await q.screenshot({path:'test-results/pc-edit-2.png'})}
await q.keyboard.press('Escape');await q.waitForTimeout(400)
await q.getByRole('button',{name:/לשכת המפלגה/}).first().click().catch(()=>{});await q.waitForTimeout(700)
for(const [k,t] of [['over','סקירה'],['lead','הנהגה'],['mem','חברים'],['wing','אגפים'],['strat','אסטרטגיה']]){await q.getByRole('tab',{name:t}).first().click().catch(()=>{});await q.waitForTimeout(500);await q.evaluate(()=>scrollTo(0,0));await q.screenshot({path:`test-results/pc-off-${k}.png`})}
for(const [k,t] of [['split','פיצול'],['merge','איחוד'],['dissolve','פירוק']]){await q.getByRole('button',{name:t,exact:true}).first().click().catch(()=>{});await q.waitForTimeout(500);await q.screenshot({path:`test-results/pc-${k}.png`});await q.keyboard.press('Escape');await q.waitForTimeout(300)}
await b.close()})()
