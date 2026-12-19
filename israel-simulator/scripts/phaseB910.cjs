const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++}
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
// simulate provider responses
let mode=401
await p.route('https://api.anthropic.com/**',r=>{ if(mode==='net') return r.abort(); const st=mode; r.fulfill({status:st,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(st===400?{error:{type:'invalid_request_error',message:'Your credit balance is too low'}}:st===200?{content:[{type:'text',text:'ok'}],stop_reason:'end_turn'}:{error:{type:'x',message:'x'}})}) })
await p.goto(U+'#/settings');await p.waitForSelector('[data-testid=model-select]')
const opts=await p.getByTestId('model-select').locator('option').allInnerTexts();ok(opts.length===3&&/Haiku/.test(opts[0])&&/Sonnet/.test(opts[1])&&/אחר/.test(opts[2]),'model dropdown: '+opts.join('|'))
ok(await p.getByTestId('model-select').inputValue()==='claude-haiku-5-5','Haiku default')
await p.getByTestId('model-select').selectOption('__other');ok(await p.getByTestId('model-other').count()===1,'Other shows free text');await p.getByTestId('model-other').fill('claude-opus-5-5')
await p.getByLabel('מפתח API').fill('sk-ant-TEST');
const T=async(m,re,l)=>{mode=m;await p.getByRole('button',{name:'בדיקת חיבור'}).click();await p.waitForTimeout(600);const t=await p.getByRole('status').filter({hasText:/✓|✗/}).first().innerText();ok(re.test(t),l+': '+t)}
await T(401,/401/,'401');await T(403,/403/,'403');await T(404,/404/,'404');await T(429,/429/,'429');await T(400,/קרדיט/,'no credit');await T('net',/רשת/,'network');await T(200,/תקין/,'ok')
const ov=await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1);ok(!ov,'no horizontal overflow')
const csp=errs.filter(e=>/Content Security Policy|CSP/i.test(e));ok(csp.length===0,'no CSP violations '+csp.join('|'))
await p.screenshot({path:'test-results/phaseB910.png'})
ok(errs.filter(e=>!/Failed to load resource/.test(e)).length===0,'no console errors '+errs.join('|'));await b.close();process.exit(bad?1:0)})()
