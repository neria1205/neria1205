// Loads dist-single/index.html inside a sandboxed iframe (allow-scripts only: no same-origin, so no localStorage/IndexedDB), with all network blocked.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path')
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const html = fs.readFileSync(path.join(__dirname, '../dist-single/index.html'), 'utf8')
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 393, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage()
  const errs = []; p.on('pageerror', e => errs.push(String(e))); const reqs = []
  await p.route('**/*', r => { const u = r.request().url(); if (u.startsWith('http')) { reqs.push(u); return r.abort() } return r.continue() })
  await p.setContent('<!doctype html><body style="margin:0"><iframe id="f" style="width:100vw;height:100vh;border:0"></iframe></body>')
  await p.evaluate(h => { const f = document.getElementById('f'); f.setAttribute('sandbox', 'allow-scripts'); f.srcdoc = h }, html)
  const fr = p.frameLocator('#f'); await fr.getByTestId('start-career').waitFor({ timeout: 15000 })
  ok(true, 'app renders in a sandboxed iframe')
  await fr.getByTestId('start-career').click(); await fr.getByLabel('שם הדמות שלך').fill('נועה'); await fr.getByLabel('מפלגה').selectOption({ index: 3 }); await fr.getByLabel('רקע',{exact:true}).selectOption('media')
  await fr.getByTestId('confirm-career').click(); await fr.getByTestId('hud61').waitFor({ timeout: 10000 }); ok(true, 'career starts')
  await fr.getByRole('button', { name: /סיום החודש/ }).click(); await fr.getByRole('button', { name: 'סיים חודש', exact: true }).click(); await fr.getByTestId('monthly-report').waitFor({ timeout: 15000 }).catch(() => {})
  ok(await fr.getByTestId('monthly-report').count() > 0, 'a month can be ended (report shown)')
  ok(errs.length === 0, 'no page errors ' + errs.join('|'))
  ok(reqs.length === 0, 'no network requests: ' + reqs.join(','))
  await b.close(); process.exit(bad ? 1 : 0)
})()
