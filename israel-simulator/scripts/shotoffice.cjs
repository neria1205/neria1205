const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const c=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const q=await c.newPage()
await q.goto(U+'#/home');await q.getByTestId('start-sandbox').click();await q.waitForTimeout(800);await q.goto(U+'#/parties');await q.waitForTimeout(900)
await q.getByRole('button',{name:/לשכת המפלגה, פיצול/}).click();await q.waitForTimeout(600)
for(const [k,n] of [['lead','הנהגה'],['mem','חברים'],['wing','אגפים'],['strat','אסטרטגיה']]){await q.getByRole('tab',{name:n}).or(q.getByRole('button',{name:n,exact:true})).first().click();await q.waitForTimeout(600)
let i=1;for(let y=0;y<4000;y+=850){await q.evaluate(y=>scrollTo(0,y),y);await q.waitForTimeout(250);const h=await q.evaluate(()=>document.body.scrollHeight);if(y>0&&y>h-900)break;await q.screenshot({path:`test-results/of-${k}-${i++}.png`})}
await q.evaluate(()=>scrollTo(0,0))}
await b.close()})()
