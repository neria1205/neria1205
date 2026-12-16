const { chromium } = require('playwright')
const URL = process.env.URL || 'http://127.0.0.1:4173/'
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
;(async () => {
  const b = await chromium.launch()
  for (const vp of [{ width: 393, height: 873 }, { width: 1360, height: 900 }]) {
    const p = await (await b.newContext({ viewport: vp, locale: 'he-IL' })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(URL + '#/storylines'); await p.waitForSelector('text=עלילות פוליטיות')
    await p.getByRole('button', { name: 'הפעל עלילה' }).click(); await p.getByLabel('מפלגה').selectOption({ index: 2 }); await p.getByRole('button', { name: 'הפעל', exact: true }).click()
    await p.waitForSelector('text=לחץ העלילה'); ok(true, `[${vp.width}] storyline started`)
    await p.getByRole('button', { name: 'תיווך' }).first().click().catch(() => {}); await p.waitForTimeout(300)
    await p.getByRole('button', { name: 'פרטים' }).first().click(); ok(await p.locator('text=יומן').isVisible(), `[${vp.width}] details open`)
    const over = await p.evaluate(() => [...document.querySelectorAll('*')].reduce((m, e) => Math.max(m, e.getBoundingClientRect().right), 0) - window.innerWidth); ok(over <= 1, `[${vp.width}] no overflow (${Math.round(over)})`)
    await p.keyboard.press('Escape'); await p.goto(URL + '#/overview'); await p.waitForTimeout(400); ok(await p.locator('text=עלילות פעילות').count() > 0, `[${vp.width}] overview card`)
    ok(!errs.length, `[${vp.width}] no errors ${errs}`)
  }
  await b.close(); console.log(fails ? 'FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0)
})()
