const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();const out='test-results/contacts';require('fs').mkdirSync(out,{recursive:true})
const ctx=await b.newContext({viewport:{width:412,height:915},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:2});const p=await ctx.newPage()
const shot=async(n,full=true)=>{await p.waitForTimeout(350);await p.screenshot({path:`${out}/${n}.png`,fullPage:full})}
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3})
await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(700);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
await p.goto(U+'#/m-outside');await p.waitForTimeout(900);await shot('1-contacts-top',false);await shot('2-contacts-full')
for(const c of ['journalist','business','labor','civil']){if(await p.getByTestId('crm-cat-'+c).count()){await p.getByTestId('crm-cat-'+c).click();await p.waitForTimeout(300);await shot('3-cat-'+c,false)}}
await p.getByTestId('crm-cat-all').click();await p.getByTestId('crm-search').fill('כהן');await p.waitForTimeout(300);await shot('4-search',false);await p.getByTestId('crm-search').fill('')
await p.getByTestId('crm-open').first().click();await p.waitForTimeout(500);await shot('5-dossier',false)
await b.close()})()
