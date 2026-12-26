const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
const EMO=/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u
;(async()=>{const b=await chromium.launch();let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1});const p=await ctx.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>{console.log('ERR',e.message);fails++})
 const ovf=async n=>ok(!(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1)),`${w} ${n}: no overflow`)
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3})
 await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 await p.goto(U+'#/m-outside');await p.waitForTimeout(800)
 const cnt=async id=>Number((await p.getByTestId('crm-cat-'+id).locator('.num').innerText()).trim())
 const got={all:await cnt('all'),mayor:await cnt('mayor'),journalist:await cnt('journalist'),donor:await cnt('donor'),business:await cnt('business'),union_civic:await cnt('union_civic'),influencer:await cnt('influencer')}
 ok(JSON.stringify(got)===JSON.stringify({all:120,mayor:25,journalist:40,donor:14,business:14,union_civic:14,influencer:13}),`${w} counts ${JSON.stringify(got)}`)
 ok((await p.getByTestId('crm-cat-union_civic').innerText()).includes('ועדים ותנועות אזרחיות'),`${w} renamed category label`)
 ok(await p.getByTestId('ally-summary').count()===1&&/תרומת הקשרים החודש/.test(await p.getByTestId('ally-summary').innerText()),`${w} monthly contribution row`)
 await ovf('list')
 // Kushmaro searchable + satire note
 await p.getByTestId('crm-search').fill('קושמרו');await p.waitForTimeout(300);ok(await p.getByTestId('crm-card').count()===1,`${w} דני קושמרו found`)
 await p.getByTestId('crm-card').first().getByTestId('crm-open').click();await p.waitForTimeout(200)
 ok(await p.getByTestId('ally-line').count()===1&&/תועלת בברית/.test(await p.getByTestId('ally-line').innerText()),`${w} one-line ally benefit in expanded card`)
 await p.getByTestId('crm-dossier').click();await p.waitForTimeout(400)
 ok(await p.getByTestId('dossier').getByTestId('satire-note').count()===1,`${w} satire notice on the real figure`)
 ok(await p.getByTestId('ally-card').count()===1&&/תמיכה פעילה/.test(await p.getByTestId('ally-card').innerText()),`${w} ally card in the sheet`)
 ok(await p.getByTestId('dossier').evaluate(e=>{const m=e.closest('[role=dialog]')||e.parentElement;return getComputedStyle(m).backgroundColor!=='rgba(0, 0, 0, 0)'}),`${w} sheet opaque`)
 await ovf('journalist sheet');await p.screenshot({path:`test-results/p30-journalist-${w}.png`});await p.keyboard.press('Escape');await p.waitForTimeout(300)
 // donor + business sheets
 for(const [cat,sel,extra] of [['donor','ally-intro',null],['business','biz-slow',null],['union_civic','ally-card',null],['influencer','ally-card',null],['mayor','ally-card',null]]){
  await p.getByTestId('crm-search').fill('');await p.getByTestId('crm-cat-'+cat).click();await p.waitForTimeout(250)
  await p.getByTestId('crm-card').first().getByTestId('crm-open').click();await p.waitForTimeout(200);await p.getByTestId('crm-dossier').click();await p.waitForTimeout(400)
  ok(await p.getByTestId(sel).count()===1,`${w} ${cat}: ${sel} present`)
  if(cat==='donor'){const bt=p.getByTestId('ally-intro');ok((await bt.boundingBox()).height>=44,`${w} intro button >=44px`);ok(await bt.isDisabled(),`${w} intro locked below trust 60`);ok(/נפתח באמון/.test(await bt.innerText()),`${w} intro shows unlock hint`)}
  if(cat==='mayor'){ok(/אזור/.test(await p.getByTestId('ally-card').innerText()),`${w} mayor sheet mentions region`)}
  ok(!EMO.test(await p.getByTestId('ally-card').innerText()),`${w} ${cat} no emoji`)
  await ovf(cat+' sheet');if(cat==='business')await p.screenshot({path:`test-results/p30-business-${w}.png`});await p.keyboard.press('Escape');await p.waitForTimeout(300)}
 await p.screenshot({path:`test-results/p30-list-${w}.png`})
 await ctx.close()}
await b.close();console.log(fails?'FAILS '+fails:'ALL PASS');process.exit(fails?1:0)})()
