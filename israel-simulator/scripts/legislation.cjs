const { chromium } = require('playwright')
const URL = process.env.URL || 'http://127.0.0.1:4173/'
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
;(async () => {
  const b = await chromium.launch()
  for (const vp of [{ width: 393, height: 873 }, { width: 1360, height: 900 }]) {
    const p = await (await b.newContext({ viewport: vp, locale: 'he-IL' })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(URL + '#/legislation'); await p.getByRole('heading', { name: 'חקיקה וועדות' }).waitFor()
    await p.getByRole('button', { name: 'הצעת חוק חדשה' }).click(); await p.getByLabel('כותרת מותאמת').pressSequentially('חוק בדיקה', { delay: 20 })
    ok(await p.getByLabel('כותרת מותאמת').inputValue() === 'חוק בדיקה', `[${vp.width}] typing keeps focus`)
    await p.getByRole('button', { name: 'הגש', exact: true }).click(); await p.waitForSelector('text=חוק בדיקה')
    await p.getByRole('button', { name: 'העבר', exact: true }).first().click(); await p.waitForTimeout(300)
    await p.getByRole('tab', { name: /היסטוריה/ }).click(); ok(await p.locator('text=התקבל').first().isVisible(), `[${vp.width}] bill passed shows in history`)
    await p.getByRole('tab', { name: 'ועדות' }).click(); await p.waitForTimeout(300)
    ok(await p.locator('text=יו"ר:').count() > 0, `[${vp.width}] committees listed`)
    const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok(over <= 1, `[${vp.width}] no overflow ${over}`); ok(!errs.length, `[${vp.width}] no errors ${errs}`)
  }
  await b.close(); console.log(fails ? 'FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0)
})()
