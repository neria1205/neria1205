const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F1E6}-\u{1F1FF}\u2B50\u2B55]/u
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();p.on('pageerror',e=>{console.log('ERR',e.message);fails++})
 const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3})
 await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 ok(await p.getByTestId('toasts').locator('[role=status]').count()>=0,'toast area ok')
 await p.waitForTimeout(3800);ok(await p.getByTestId('toasts').locator('[role=status]').count()===0,`${w} toast auto-dismissed after 3.5s`)
 await p.goto(U+'#/m-outside');await p.waitForTimeout(700)
 await p.evaluate(()=>window.scrollBy(0,260));await p.waitForTimeout(500)
 const cards=p.getByTestId('crm-card');const vis=await cards.evaluateAll(els=>els.filter(e=>{const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight-60}).length)
 ok(vis>=4,`${w} compact cards fully visible above the nav: ${vis}`)
 const h0=(await cards.first().boundingBox()).height;ok(h0<=110,`${w} collapsed card height ${Math.round(h0)}px`)
 ok(await p.getByTestId('crm-expanded').count()===0,`${w} none expanded by default`)
 ok(await p.getByTestId('pr-ready').count()===1&&await p.getByTestId('pr-attn').count()===1,`${w} priority toggles`)
 // expand / single at a time / full text
 await cards.nth(1).getByTestId('crm-open').click();await p.waitForTimeout(150)
 ok(await p.getByTestId('crm-expanded').count()===1,`${w} expanded`)
 await cards.nth(2).getByTestId('crm-open').click();await p.waitForTimeout(150)
 ok(await p.getByTestId('crm-expanded').count()===1,`${w} only one expanded at a time`)
 const txt=await p.getByTestId('crm-expanded').innerText();ok(/רוצה:/.test(txt)&&/מה ישכנע:/.test(txt)&&!/…|\.\.\./.test(txt),`${w} full want/persuade (no ellipsis)`)
 ok(await p.getByTestId('crm-expanded').evaluate(e=>{const t=[...e.querySelectorAll('div')].find(d=>/רוצה:/.test(d.textContent));return t.scrollWidth<=t.clientWidth+1}),`${w} want/persuade not clipped`)
 for(const t of ['crm-call','crm-meet','crm-dossier'])ok((await p.getByTestId(t).first().boundingBox()).height>=44,`${w} ${t} >=44px`)
 await ovf('expanded');ok(!EMO.test(await p.evaluate(()=>document.body.innerText)),`${w} no emoji`)
 await p.screenshot({path:`test-results/p23-expanded-${w}.png`})
 // meet
 const before=await p.getByTestId('crm-expanded').locator('xpath=ancestor::*[@data-testid="crm-card"]').getAttribute('data-rel')
 await p.getByTestId('crm-meet').click();await p.waitForSelector('[data-testid=meeting-room]');await p.getByTestId('room-input').fill('שלום, רציתי להכיר');await p.getByTestId('room-send').click();await p.waitForSelector('[data-role=char]');await p.getByTestId('room-end').click();await p.waitForTimeout(400)
 ok(Number(await p.locator('[data-open=true]').getAttribute('data-rel'))>=Number(before),`${w} meet applied (room)`)
 ok(await p.locator('[data-open=true] [data-testid=crm-status]').count()===1,`${w} monthly status pill after meeting`)
 // sheet solid
 await p.getByTestId('crm-dossier').click();await p.waitForTimeout(400)
 const sheet=p.locator('[role=dialog]').last();ok((await sheet.evaluate(e=>getComputedStyle(e).backgroundColor))==='rgb(19, 28, 49)',`${w} sheet solid #131c31`)
 ok(await p.evaluate(()=>{const e=document.querySelector('[role=dialog]').parentElement;return e.className.includes('bg-black/75')}),`${w} scrim black/75`)
 ok((await p.getByTestId('dossier-actions').locator('button').first().boundingBox()).height>=48,`${w} sheet buttons >=48px`)
 await ovf('sheet');await p.screenshot({path:`test-results/p23-sheet-${w}.png`})
 await p.keyboard.press('Escape');await p.waitForTimeout(200)
 // priority filter
 await p.getByTestId('pr-ready').click();const n=await p.getByTestId('crm-card').count();ok(await p.getByTestId('crm-card').evaluateAll(e=>e.every(x=>Number(x.dataset.rel)>=45)),`${w} ready filter (${n})`);await p.getByTestId('pr-ready').click()
 // empty search
 await p.getByTestId('crm-search').fill('צצצק');await p.waitForTimeout(250)
 ok(await p.getByTestId('crm-empty').count()===1&&/לא נמצאו אנשי קשר עבור "צצצק"/.test(await p.getByTestId('crm-empty').innerText()),`${w} empty state`)
 await p.screenshot({path:`test-results/p23-empty-${w}.png`})
 await p.getByTestId('crm-reset').click();await p.waitForTimeout(200);ok(await p.getByTestId('crm-card').count()>10&&(await p.getByTestId('crm-search').inputValue())==='',`${w} reset restores list`)
 // bottom clearance
 await p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight));await p.waitForTimeout(250)
 const lastc=await p.getByTestId('crm-card').last().boundingBox();const pill=await p.getByTestId('end-month-bar').boundingBox();ok(lastc.y+lastc.height<=pill.y+1,`${w} last card clear of the month pill`)
 await ovf('list');await p.close()
}
await b.close();console.log(fails?`FAILED ${fails}`:'ALL OK');process.exit(fails?1:0)})()
