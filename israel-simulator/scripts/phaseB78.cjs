const { chromium } = require('playwright'); const U='http://127.0.0.1:4173/'
;(async()=>{const b=await chromium.launch();let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++}
const ctx=await b.newContext({viewport:{width:390,height:844},locale:'he-IL',hasTouch:true,isMobile:true});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e)));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())})
await p.goto(U+'#/home');await p.getByTestId('start-career').click()
await p.getByLabel('שם הדמות שלך').fill('נועה');await p.getByLabel('מפלגה').selectOption({index:3});await p.getByTestId('confirm-career').click()
await p.waitForSelector('[data-testid=ceremony]');await p.getByTestId('ceremony-skip').click();if(await p.getByTestId('ceremony').count())await p.getByTestId('ceremony-skip').click()
if(await p.waitForSelector('[data-testid=spotlight]',{timeout:2500}).then(()=>true,()=>false))await p.getByTestId('spot-dismiss').click()
await p.goto(U+'#/chat');await p.waitForSelector('[data-testid=chat-picker]');await p.waitForTimeout(500)
await p.getByLabel('חיפוש דמות או שיחה').fill('כהן');await p.waitForTimeout(300);await p.getByTestId('chat-picker').locator('ul button').first().click()
await p.waitForSelector('[data-testid=chat-thread]')
const ta=p.getByLabel('הודעה');const say=async t=>{const n=await p.locator('[data-testid=chat-log] [data-role=char]').count();await ta.fill(t);await p.getByRole('button',{name:'שלח'}).click();await p.waitForFunction(n=>document.querySelectorAll('[data-testid=chat-log] [data-role=char]').length>n,n,{timeout:5000});return p.locator('[data-testid=chat-log] [data-role=char]').last().innerText()}
const r1=await say('שלום, מה העמדה שלך בנושא יוקר המחיה?');ok(!/^שלום\. בוא|^שלום, טוב לראות/.test(r1.trim()),'greeting+topic gets topic reply: '+r1.slice(0,70))
const r2=await say('שלום');ok(/שלום/.test(r2),'plain greeting: '+r2.slice(0,50))
const u=await p.getByTestId('chat-usage').innerText();ok(/תשובות תבנית|תשובת תבנית אחת|שתי תשובות תבנית/.test(u),'usage counter: '+u)
ok(/שתי תשובות תבנית|תשובת תבנית אחת|\d+ תשובות תבנית/.test(u),'plural form ok')
const ov=await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth+1);ok(!ov,'no horizontal overflow')
ok(errs.length===0,'no console errors '+errs.join('|'));await b.close();process.exit(bad?1:0)})()
