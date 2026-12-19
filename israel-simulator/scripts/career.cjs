const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch(); let bad = 0
  for (const w of [360, 393]) {
    const p = await b.newPage({ viewport: { width: w, height: 851 }, deviceScaleFactor: 1 }); const errs = []
    p.on('pageerror', e => errs.push(String(e)))
    await p.goto('http://localhost:4173/#/career'); await p.waitForTimeout(1200)
    await p.fill('input', 'דנה'); await p.getByRole('button', { name: 'התחל קריירה' }).click(); await p.waitForTimeout(400)
    let stage = '1.1'
    for (let i = 0; i < 80 && !/^1\.[3-9]|^[23]/.test(stage); i++) {
      const sel = p.locator('select[aria-label="בחרו מפלגה"]')
      if (await sel.count()) { await sel.selectOption({ index: 1 }); await p.getByRole('button', { name: 'הצטרף/י למפלגה' }).click(); await p.waitForTimeout(150) }
      const btns = p.locator('main button:not([disabled])').filter({ hasText: /נק׳/ })
      for (let k = 0; k < 4; k++) { const n = await btns.count(); const j = n ? [0, 1, 2, 3, 4, 5, 6, 7][k % Math.min(n, 3)] : -1; if (j < 0) break; const t = await btns.nth(j).innerText(); if (/פרישה/.test(t)) continue; await btns.nth(j).click().catch(() => {}); await p.waitForTimeout(60) }
      await p.getByRole('button', { name: 'התקדם שבוע' }).click(); await p.waitForTimeout(120)
      stage = (await p.locator('main').innerText()).match(/\((\d\.\d)\)/)?.[1] || stage
    }
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)
    console.log(w, 'stage', stage, 'overflow', overflow, 'errors', errs.length)
    if (overflow || errs.length || !/^1\.[3-9]|^[23]/.test(stage)) bad++
    await p.screenshot({ path: `/tmp/claude-0/s/332821090589/scratchpad/career${w}.png` }); await p.close()
  }
  await b.close(); console.log(bad ? 'FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0)
})()
