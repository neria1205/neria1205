const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch(); let bad = 0
  for (const [w, h] of [[360, 800], [412, 915]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'he-IL' })
    await ctx.addInitScript(() => { window.__IS_TEST__ = true; localStorage.setItem('israel-intro-seen', '1') })
    const p = await ctx.newPage(); await p.goto('http://localhost:4173/#/home'); await p.getByTestId('start-career').click()
    await p.getByLabel('שם הדמות שלך').fill('נועה לוי'); await p.getByLabel('מפלגה', { exact: true }).selectOption({ index: 3 }); await p.getByTestId('confirm-career').click()
    await p.waitForSelector('[data-testid=ceremony]'); await p.getByTestId('ceremony-skip').click(); await p.getByTestId('spot-dismiss').click().catch(() => {})
    await p.waitForSelector('[data-testid=month-groups]'); await p.waitForTimeout(400)
    const r = await p.evaluate(() => { const g = document.querySelector('[data-testid=grp-knesset]').getBoundingClientRect(); const g2 = document.querySelector('[data-testid=grp-public]').getBoundingClientRect()
      return { ov: document.documentElement.scrollWidth - innerWidth, top: g.top, bot: g.bottom, bot2: g2.bottom, vh: innerHeight, spot: document.querySelectorAll('[data-testid=spotlight]').length, minority: !!document.querySelector('[data-testid=minority-banner]'), risk: !!document.querySelector('[data-testid=risk-chip-month]'), missions: document.querySelector('[data-testid=starter-missions]')?.getBoundingClientRect().height, tile: g.height } })
    const above = r.bot < r.vh - 150 && r.bot2 < r.vh - 150
    console.log(w, JSON.stringify(r), above ? 'ABOVE FOLD OK' : 'FOLD FAIL'); if (r.ov > 0 || !above || r.minority || r.risk || r.spot > 1 || r.missions > 80) bad++
    await p.screenshot({ path: `/tmp/p5-${w}.png` }); await ctx.close()
  }
  await b.close(); console.log(bad ? 'FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0)
})()
