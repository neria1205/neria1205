const { chromium } = require('playwright')
const SHOT = '/tmp/claude-0/s/332821090589/scratchpad/'
;(async () => {
  const b = await chromium.launch(); let bad = 0
  for (const w of [360, 393]) {
    const p = await b.newPage({ viewport: { width: w, height: 851 }, deviceScaleFactor: 1 }); const errs = []
    p.on('pageerror', e => errs.push(String(e)))
    const check = async (name) => { const o = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth); if (o) { bad++; console.log(w, name, 'OVERFLOW') } }
    await p.goto('http://localhost:4173/#/nation'); await p.waitForTimeout(1500)
    for (const tab of ['ביטחון', 'חוץ', 'בוחרים', 'רשויות ומפה', 'יועצים', 'ארגון ותקשורת']) {
      await p.getByRole('tab', { name: tab, exact: true }).or(p.getByRole('button', { name: tab, exact: true })).first().click(); await p.waitForTimeout(250)
      await check(tab); if (tab === 'רשויות ומפה') await p.screenshot({ path: `${SHOT}nation-map${w}.png` })
    }
    // actions: build HQ, hire, fund
    await p.getByRole('tab', { name: 'יועצים', exact: true }).or(p.getByRole('button', { name: 'יועצים', exact: true })).first().click(); await p.getByRole('button', { name: 'העסק' }).first().click(); await p.waitForTimeout(250)
    await p.getByRole('tab', { name: 'ארגון ותקשורת', exact: true }).or(p.getByRole('button', { name: 'ארגון ותקשורת', exact: true })).first().click(); await p.waitForTimeout(150)
    await p.getByRole('button', { name: /הקם/ }).first().click().catch(() => {}); await p.waitForTimeout(200)
    await p.getByRole('tab', { name: 'יועצים', exact: true }).or(p.getByRole('button', { name: 'יועצים', exact: true })).first().click(); await p.waitForTimeout(150)
    const txt = await p.locator('main').innerText(); if (!/המלצה|אין המלצה/.test(txt)) { bad++; console.log(w, 'advisor not hired') }
    await p.screenshot({ path: `${SHOT}nation-adv${w}.png` })
    for (const r of ['security', 'economy', 'media']) { await p.goto('http://localhost:4173/#/' + r); await p.waitForTimeout(700); await check(r) }
    // election: dissolve → campaign → elections → night
    await p.goto('http://localhost:4173/#/commands'); await p.waitForTimeout(800)
    await p.getByRole('button', { name: 'פזר את הכנסת ופתח בחירות' }).click(); await p.waitForTimeout(200)
    await p.getByRole('button', { name: 'פזר', exact: true }).last().click().catch(() => {}); await p.waitForTimeout(400)
    await p.goto('http://localhost:4173/#/elections'); await p.waitForTimeout(800)
    for (let i = 0; i < 4; i++) { const bt = p.getByRole('button', { name: /שבועות/ }).first(); if (await bt.count()) { await bt.click(); await p.waitForTimeout(200) } }
    await p.screenshot({ path: `${SHOT}elec-dbg${w}.png` })
    const hold = p.getByRole('button', { name: /קיימו בחירות/ }).first(); if (await hold.count()) { await hold.click(); await p.waitForTimeout(500) } else { console.log(w, 'no hold button') }
    await p.getByRole('button', { name: 'ערב בחירות' }).or(p.getByRole('tab', { name: 'ערב בחירות' })).first().click(); await p.waitForTimeout(300)
    await p.getByRole('button', { name: 'הצג הכול' }).click(); await p.waitForTimeout(300)
    const night = await p.locator('main').innerText(); if (!/מתמטיקת קואליציה/.test(night)) { bad++; console.log(w, 'night missing') }
    await check('night'); await p.screenshot({ path: `${SHOT}night${w}.png` })
    console.log(w, 'errors', errs.length, errs.slice(0, 2)); if (errs.length) bad++
    await p.close()
  }
  await b.close(); console.log(bad ? 'FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0)
})()
