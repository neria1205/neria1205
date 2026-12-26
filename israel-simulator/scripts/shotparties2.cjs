const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const q=await c.newPage()
await q.goto(U+'#/home');await q.getByTestId('start-sandbox').click();await q.waitForTimeout(800);await q.goto(U+'#/parties');await q.waitForTimeout(900)
const frames=async n=>{let i=1;for(let y=0;y<5000;y+=800){await q.evaluate(y=>scrollTo(0,y),y);await q.waitForTimeout(250);const h=await q.evaluate(()=>document.body.scrollHeight);if(y>0&&y>h-850)break;await q.screenshot({path:`test-results/pe-${n}-${i++}.png`})}await q.evaluate(()=>scrollTo(0,0))}
await frames('profile')
await q.getByRole('button',{name:/עריכה/}).first().click();await q.waitForTimeout(600);await q.screenshot({path:'test-results/pe-edit-1.png'})
const m=q.locator('[role=dialog]');if(await m.count()){await m.evaluate(e=>{const s=e.querySelector('.overflow-y-auto')||e;s.scrollTo(0,9999)});await q.waitForTimeout(300);await q.screenshot({path:'test-results/pe-edit-2.png'})}
await q.keyboard.press('Escape');await q.waitForTimeout(300);if(await m.count())await q.getByRole('button',{name:/ביטול|סגירה|✕/}).first().click().catch(()=>{})
await q.waitForTimeout(300)
await q.locator('button[class*=danger], button:has(svg.lucide-trash-2)').first().click().catch(()=>{});await q.waitForTimeout(500);await q.screenshot({path:'test-results/pe-delete.png'});await q.keyboard.press('Escape');await q.waitForTimeout(300)
await q.getByRole('button',{name:/לשכת המפלגה, פיצול/}).click().catch(()=>{});await q.waitForTimeout(600)
for(const [k,t] of [['split','פיצול'],['merge','איחוד'],['dissolve','פירוק']]){await q.getByRole('button',{name:t,exact:true}).first().click().catch(()=>{});await q.waitForTimeout(500);await q.screenshot({path:`test-results/pe-${k}.png`});await q.keyboard.press('Escape');await q.waitForTimeout(300)}
await b.close()})()
