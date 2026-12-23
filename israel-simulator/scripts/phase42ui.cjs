const { chromium } = require('playwright')
;(async()=>{const b=await chromium.launch();let f=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)f++}
const UA='Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
const url='file:///home/user/neria1205/israel-simulator/dist-single/index.html'
{const c=await b.newContext({viewport:{width:393,height:852},isMobile:true,hasTouch:true,userAgent:UA});const p=await c.newPage();await p.goto(url);await p.waitForTimeout(8000)
 ok(await p.locator('#boot').count()===0,'game mounts from a local file and the boot splash is gone');ok((await p.evaluate(()=>document.body.innerText)).includes('קריירה'),'home screen rendered');await c.close()}
{const c=await b.newContext({viewport:{width:393,height:852},isMobile:true,javaScriptEnabled:false,userAgent:UA});const p=await c.newPage();await p.goto(url);await p.waitForTimeout(500)
 ok((await p.locator('#boot').innerText()).includes('JavaScript'),'no-JS preview shows an explanation instead of a blank screen');await p.screenshot({path:'test-results/p42-nojs.png'});await c.close()}
{const c=await b.newContext({viewport:{width:393,height:852},isMobile:true,userAgent:UA});const p=await c.newPage()
 let h=require('fs').readFileSync('dist-single/index.html','utf8');h=h.replace(/<script type="module"[^>]*>/,'<script type="module">throw new Error("boom test");');await p.setContent(h);await p.waitForTimeout(7000)
 const tx=await p.locator('#boot').innerText();ok(tx.includes('לא עלה')&&tx.includes('boom test'),'a failed start shows the message and the error after 6 seconds');await p.screenshot({path:'test-results/p42-fail.png'});await c.close()}
await b.close();console.log(f?'FAILED':'ALL PASS');process.exit(f?1:0)})()
