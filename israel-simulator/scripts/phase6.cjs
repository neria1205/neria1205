const { chromium } = require('playwright')
const URL = 'http://127.0.0.1:4173/'; const SHOT = '/tmp/claude-0/s/332821090589/scratchpad/'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    let calls = 0
    await ctx.route('https://api.anthropic.com/**', r => { calls++; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: '{"text":"תיאור סיפורי שנוסח על ידי המודל לבדיקה"}' }] }) }) })
    // offline default: template text
    await p.goto(URL + '#/overview'); await p.waitForTimeout(1800)
    const t0 = await p.getByTestId('narrative').first().innerText().catch(() => ''); ok(/תבנית/.test(t0), `${w} template narrative offline`); ok(calls === 0, `${w} no network call when disabled`)
    // enable LLM in settings
    await p.goto(URL + '#/settings'); await p.waitForTimeout(600)
    await p.getByRole('checkbox', { name: /הפעל נוסח/ }).check(); await p.getByLabel('מפתח API').fill('sk-test-key'); await p.waitForTimeout(400)
    await p.goto(URL + '#/overview'); await p.reload(); await p.waitForTimeout(2200)
    const t1 = await p.getByTestId('narrative').first().innerText().catch(() => ''); ok(/מודל שפה/.test(t1) && /המודל/.test(t1), `${w} LLM narrative shown when enabled`); ok(calls > 0, `${w} provider called`)
    let o = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth); ok(!o, `${w} no overflow overview/settings`)
    await p.goto(URL + '#/settings'); await p.waitForTimeout(500); o = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth); ok(!o, `${w} settings no overflow`)
    await p.screenshot({ path: `${SHOT}settings-narr${w}.png` })
    // fictional world
    await p.goto(URL + '#/home'); await p.getByRole('button', { name: 'משחק חדש' }).click(); await p.getByPlaceholder('לדוגמה: ישראל נשיאותית').fill('עולם בדיוני')
    await p.getByLabel('מצב דמויות').selectOption('fictional'); await p.getByRole('button', { name: 'התחל עולם חדש' }).click(); await p.waitForSelector('text=מרכז הפיקוד', { timeout: 8000 })
    const body = await p.locator('body').innerText(); ok(!/איזנקוט|נתניהו|ליכוד/.test(body), `${w} fictional world shows no real names`)
    await p.goto(URL + '#/knesset'); await p.waitForTimeout(800); const k = await p.locator('main').innerText(); ok(!/נתניהו|איזנקוט|לפיד|גנץ/.test(k), `${w} knesset page has no real MKs`)
    o = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth); ok(!o, `${w} knesset no overflow`)
    ok(errs.length === 0, `${w} no page errors ${errs.slice(0, 1)}`); await ctx.close()
  }
  await b.close(); console.log(bad ? 'FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0)
})()
