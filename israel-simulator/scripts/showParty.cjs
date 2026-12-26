const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});await ctx.addInitScript(()=>{window.__IS_TEST__=true});const p=await ctx.newPage()
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(500);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
await p.evaluate(()=>{location.hash='#/m-party'});await p.waitForSelector('[data-testid=ptab-rail]',{timeout:8000});await p.waitForTimeout(6500)
const shot=async n=>{await p.waitForTimeout(500);await p.screenshot({path:`test-results/show/party-${n}.png`});await p.screenshot({path:`test-results/show/party-${n}-full.png`,fullPage:false});console.log('shot',n)}
await p.evaluate(()=>{document.querySelector('.overflow-y-auto')?.scrollTo(0,0)});await shot('0-top')
const tabs=[['org','ארגון ומטה'],['camp','מחנה ופריימריז'],['voice','הסברה'],['moves','מהלכים']]
const sc=()=>p.evaluate(()=>{const c=[...document.querySelectorAll('*')].filter(e=>e.scrollHeight>e.clientHeight+40&&/(auto|scroll)/.test(getComputedStyle(e).overflowY)).sort((a,b)=>b.scrollHeight-a.scrollHeight)[0];window.__sc=c||document.scrollingElement;return window.__sc.scrollHeight-window.__sc.clientHeight})
for(const [id,label] of tabs){await p.getByTestId('ptab-rail').getByRole('tab',{name:label}).click();await p.waitForTimeout(500);await p.evaluate(()=>window.__sc&&window.__sc.scrollTo(0,0));const h=await sc();console.log(id,'scrollable',h);await p.evaluate(()=>window.__sc.scrollTo(0,0));await shot(id)
 if(h>0){await p.evaluate(y=>window.__sc.scrollTo(0,y),h);await shot(id+'-bottom')}
}
await b.close()})()
