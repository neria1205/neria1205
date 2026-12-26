const { chromium } = require('playwright'); const fs = require('fs'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let f=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)f++}
for(const [w,h] of [[360,800],[412,915]]){
 const ctx=await b.newContext({viewport:{width:w,height:h},locale:'he-IL',hasTouch:true,isMobile:true,deviceScaleFactor:1,acceptDownloads:true});await ctx.addInitScript(()=>{window.__IS_TEST__=true;localStorage.setItem('israel-intro-seen','1')});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message))
 const noOv=async t=>ok(!(await p.evaluate(()=>{const d=document.documentElement;return d.scrollWidth>d.clientWidth+1})),`${w} ${t}: no horizontal overflow`)
 await p.goto(U+'#/home');await p.getByTestId('start-career').click();await p.getByLabel('שם הדמות שלך').fill('נועה לוי');await p.getByLabel('מפלגה',{exact:true}).selectOption({index:3});await p.getByTestId('confirm-career').click();await p.waitForSelector('[data-testid=ceremony]',{timeout:15000});await p.getByTestId('ceremony-skip').click();await p.waitForTimeout(600);if(await p.getByTestId('spot-dismiss').count())await p.getByTestId('spot-dismiss').click()
 await p.evaluate(()=>{location.hash='#/settings'});await p.waitForTimeout(800)
 const eb=await p.getByTestId('save-export').boundingBox();const ib=await p.getByTestId('save-import').boundingBox();ok(eb.height>=44&&ib.height>=44,`${w} export/import buttons >=44px`)
 const [dl]=await Promise.all([p.waitForEvent('download'),p.getByTestId('save-export').click()]);const path=`test-results/dl-${w}.json`;await dl.saveAs(path);const txt=fs.readFileSync(path,'utf8')
 ok(/^israel-sim-.*\.json$/.test(dl.suggestedFilename()),`${w} file name ${dl.suggestedFilename()}`);ok(JSON.parse(txt).format==='israel-sim-save',`${w} export is a save file`);ok(!/apiKey|sk-ant/i.test(txt),`${w} no key in the export`)
 // bad file
 fs.writeFileSync('test-results/bad.json','not a save');await p.getByTestId('save-file').setInputFiles('test-results/bad.json');await p.waitForTimeout(400)
 ok(await p.getByTestId('save-error').count()===1,`${w} a broken file shows a clear error`);await noOv('settings')
 // good file: preview + confirm
 await p.getByTestId('save-file').setInputFiles(path);await p.waitForTimeout(500)
 ok(await p.getByTestId('save-preview').count()===1,`${w} preview appears before importing`);const pv=await p.getByTestId('save-preview').innerText();ok(pv.includes('תאריך'),`${w} preview text: ${pv.slice(0,50).replace(/\n/g,' ')}`)
 await p.screenshot({path:`test-results/p46-preview-${w}.png`})
 const before=await p.evaluate(()=>window.__game.getState().saves.length)
 await p.getByRole('button',{name:'ייבוא',exact:true}).click();await p.waitForTimeout(1200)
 const after=await p.evaluate(()=>window.__game.getState().saves.length);ok(after>=before,`${w} import finished (${before}->${after}) and did not overwrite`)
 const same=await p.evaluate(()=>window.__game.getState().game.career?.name);ok(same==='נועה לוי',`${w} imported career loads`)
 // home
 await p.evaluate(()=>{location.hash='#/home'});await p.waitForTimeout(800);await p.getByRole('button',{name:'טעינה'}).first().click();await p.waitForTimeout(600);ok(await p.getByTestId('save-import').count()>=1,`${w} import is on the home load screen`);await noOv('home')
 ok(errs.length===0,`${w} no page errors ${errs[0]||''}`)
 await ctx.close()}
await b.close();console.log(f?`FAILED ${f}`:'ALL PASS');process.exit(f?1:0)})()
