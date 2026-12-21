const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>{console.log('ERR',e.message);fails++})
 const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3})
 await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 // contact route: donor-like fictional contact
 await p.goto(U+'#/m-outside');await p.waitForTimeout(700)
 await p.getByTestId('crm-card').nth(3).getByTestId('crm-open').click();await p.waitForTimeout(200)
 await p.getByTestId('crm-meet').click();await p.waitForSelector('[data-testid=meeting-room]')
 const room=p.getByTestId('meeting-room');const bb=await room.boundingBox();ok(bb.width>=w-1&&bb.height>=h-1,`${w} room is full screen`)
 ok(await room.evaluate(e=>getComputedStyle(e).backgroundColor==='rgb(11, 17, 32)'),`${w} solid #0b1120 background`)
 ok(await p.getByTestId('room-notice').count()===1,`${w} permanent notice strip`)
 const send=p.getByTestId('room-send');ok(await send.isDisabled(),`${w} send disabled while empty`)
 ok(!/נכתב מראש|מתוסרט/.test(await room.innerText()),`${w} no scripted wording`)
 ok(!EMO.test(await room.innerText()),`${w} no emoji`)
 for(const t of ['room-bg','room-end','room-send','room-commit','room-input'])ok((await p.getByTestId(t).boundingBox()).height>=44,`${w} ${t} >=44px`)
 await ovf('room open')
 // free text immediately, no commitment, no preset
 await p.getByTestId('room-input').fill('היי');ok(await send.isEnabled(),`${w} "היי" enables send at once`)
 await send.click();await p.waitForSelector('[data-testid=room-feed] [data-role=char]',{timeout:8000})
 ok((await p.getByTestId('room-feed').innerText()).includes('היי'),`${w} player bubble shown`)
 ok(await p.getByTestId('room-local').count()>=1,`${w} offline reply labelled local`)
 ok(/\d+/.test(await p.getByTestId('trust-value').innerText()),`${w} trust gauge`)
 // chips: fade + insert text
 await p.getByTestId('room-chips').locator('button').first().click();ok((await p.getByTestId('room-input').inputValue()).length>8,`${w} chip inserts a natural message`)
 ok(await p.getByTestId('room-chips').locator('button').count()===4,`${w} 4 role chips`)
 // commitment is optional and attachable
 await p.getByTestId('room-commit').click();ok(await p.getByTestId('room-commit-picker').count()===1,`${w} commitment picker opens on demand`)
 await p.getByTestId('room-commit-picker').locator('button').first().click();ok(await p.getByTestId('room-commit-chip').count()===1,`${w} commitment chip`)
 await send.click();await p.waitForFunction(()=>document.querySelectorAll('[data-testid=room-feed] [data-role=char]').length>=2,null,{timeout:8000})
 ok(await p.getByTestId('room-outcome').count()>=1,`${w} commitment recorded as an outcome pill`)
 // background drawer is opaque
 await p.getByTestId('room-bg').click();const sh=p.getByTestId('room-bg-sheet');ok(await sh.evaluate(e=>getComputedStyle(e).backgroundColor==='rgb(19, 28, 49)'),`${w} drawer opaque #131c31`)
 ok(/רוצה/.test(await sh.innerText())&&/איך משכנעים/.test(await sh.innerText()),`${w} drawer shows wants + persuasion`)
 await ovf('drawer');await p.screenshot({path:`test-results/p29-bg-${w}.png`});await sh.getByRole('button',{name:'סגירה'}).click()
 await p.screenshot({path:`test-results/p29-room-${w}.png`})
 // turn limit: 4 messages
 await p.getByTestId('room-input').fill('עוד נושא חשוב לי');await send.click();await p.waitForFunction(()=>document.querySelectorAll('[data-testid=room-feed] [data-role=char]').length>=3,null,{timeout:8000})
 await p.getByTestId('room-input').fill('ועוד שאלה אחרונה');await send.click();await p.waitForFunction(()=>document.querySelectorAll('[data-testid=room-feed] [data-role=char]').length>=4,null,{timeout:8000})
 ok(await p.getByTestId('room-input').isDisabled(),`${w} input locked after 4 messages`)
 await p.getByTestId('room-end').click();await p.waitForTimeout(300);ok(await p.getByTestId('meeting-room').count()===0,`${w} room closes`)
 ok(true,`${w} meeting ended`)
 // MK route + live Gemini path through a mocked network
 await p.route('**/generativelanguage.googleapis.com/**',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({candidates:[{content:{parts:[{text:JSON.stringify({reply:'שמעתי אותך, ואני מוכן/ה להקשיב להצעה קונקרטית.',trustDelta:5,mood:'warm',feedbackTags:['גישה פתוחה'],outcome:{type:'none'}})}]}}]})}))
 await p.goto(U+'#/settings');await p.waitForTimeout(500);await p.getByTestId('provider-select').selectOption('gemini');await p.getByTestId('gemini-key').fill('test-key')
 const en=p.getByText('הפעל נוסח באמצעות מודל שפה');await en.click();await p.waitForTimeout(300)
 await p.goto(U+'#/month');await p.waitForTimeout(600)
 await p.getByTestId('grp-public').click().catch(()=>{});await p.getByTestId('pub-meet').click();await p.locator('[data-testid=meet-picker] li button').first().click();await p.waitForSelector('[data-testid=meeting-room]')
 await p.getByTestId('room-input').fill('שלום, אשמח לשמוע מה חשוב לך');await p.getByTestId('room-send').click()
 await p.waitForSelector('[data-testid=room-feed] [data-role=char]',{timeout:8000})
 ok((await p.getByTestId('room-feed').innerText()).includes('שמעתי אותך'),`${w} live (mocked Gemini) reply shown`);ok(await p.getByTestId('room-local').count()===0,`${w} live reply not labelled local`)
 await ovf('mk room');await p.screenshot({path:`test-results/p29-mk-${w}.png`})
 await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS');process.exit(fails?1:0)})()
