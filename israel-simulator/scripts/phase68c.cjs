const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++}
for(const w of [360,393]){const ctx=await b.newContext({viewport:{width:w,height:851},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
await p.waitForSelector('[data-testid=spotlight]');await p.getByTestId('spot-dismiss').click()
await p.getByTestId('grp-public').click();await p.getByTestId('pub-meet').click()
ok(await p.getByRole('button',{name:'שיחה',exact:true}).count()===0,`${w} no separate chat button`)
await p.getByRole('button',{name:/^פגישה עם/}).first().click()
await p.getByRole('radio',{name:/הצעת ברית/}).click()
await p.getByTestId('meet-say').fill('שלום, אני רוצה ברית איתך סביב דיור. אני מבטיח לתמוך בך.')
await p.getByRole('button',{name:/קיים פגישה/}).click();await p.waitForSelector('[data-testid=meeting-result]')
await p.waitForTimeout(2500);await p.screenshot({path:'test-results/dbg.png'});await p.waitForSelector('[data-testid=meet-chat] [data-role=char]',{timeout:8000});ok(true,`${w} MK replied`)
await p.getByTestId('meet-chat-input').fill('מה אתה צריך ממני?');await p.getByTestId('meet-chat').getByRole('button',{name:'שלח'}).click()
await p.waitForFunction(()=>document.querySelectorAll('[data-testid=meet-chat] [data-role=char]').length>=2,null,{timeout:8000});ok(true,`${w} follow-up reply`)
await p.screenshot({path:`test-results/phase68c-${w}.png`})
ok(errs.length===0,`${w} no errors ${errs.join('|').slice(0,200)}`);await ctx.close()}
await b.close();process.exit(bad)})()
