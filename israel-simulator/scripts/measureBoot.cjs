// node scripts/measureBoot.cjs <port>: JS bytes (raw / gzip) the browser downloads before the home screen is usable
const { chromium } = require('playwright'); const zlib = require('zlib')
;(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:412,height:915}})).newPage();let raw=0,gz=0,n=0
 p.on('response',async r=>{try{if(/\.js(\?|$)/.test(r.url())){const buf=await r.body();raw+=buf.length;gz+=zlib.gzipSync(buf).length;n++}}catch{}})
 const t0=Date.now();await p.goto(`http://127.0.0.1:${process.argv[2]||4173}/#/home`);await p.waitForSelector('[data-testid=start-career]',{timeout:20000});const ms=Date.now()-t0;await p.waitForTimeout(500)
 console.log(JSON.stringify({scripts:n,rawKB:Math.round(raw/1024),gzipKB:Math.round(gz/1024),homeReadyMs:ms}));await b.close()})()
