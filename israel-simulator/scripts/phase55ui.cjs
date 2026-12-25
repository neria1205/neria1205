const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch(); const out = []
  for (const w of [360, 412]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 915 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true })
    const pg = await ctx.newPage(); await pg.addInitScript(() => { window.__IS_TEST__ = true; localStorage.setItem('israel-intro-seen', '1') })
    await pg.goto('http://localhost:4173/#/home'); await pg.getByTestId('start-career').click()
    await pg.getByLabel('שם הדמות שלך').fill('בדיקה'); await pg.getByLabel('מפלגה', { exact: true }).selectOption({ index: 3 }); await pg.getByTestId('confirm-career').click()
    await pg.waitForSelector('[data-testid=ceremony]'); await pg.getByTestId('ceremony-skip').click(); await pg.getByTestId('spot-dismiss').click().catch(() => {})
    await pg.waitForTimeout(500)
    const m = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, ch: !!document.querySelector('[data-testid=challenge-pick]'), asp: !!document.querySelector('[data-testid=aspiration-pick]'), ban: !!document.querySelector('[data-testid=session-banner]') }))
    out.push({ w, ...m, ms: !!(await pg.$('[data-testid=milestones]')) }); if (w === 412) await pg.screenshot({ path: '/tmp/p55.png', fullPage: false })
    await ctx.close()
  }
  console.log(JSON.stringify(out)); await b.close()
})()
;(async () => {
  const { chromium: c2 } = require('playwright'); const b = await c2.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } }); const pg = await ctx.newPage()
  await pg.addInitScript(() => { window.__IS_TEST__ = true; localStorage.setItem('israel-intro-seen', '1') })
  await pg.goto('http://localhost:4173/#/home'); await pg.getByTestId('start-career').click(); await pg.getByLabel('שם הדמות שלך').fill('בדיקה'); await pg.getByLabel('מפלגה', { exact: true }).selectOption({ index: 3 }); await pg.getByTestId('confirm-career').click()
  await pg.waitForSelector('[data-testid=ceremony]'); await pg.getByTestId('ceremony-skip').click(); await pg.getByTestId('spot-dismiss').click().catch(() => {}); await pg.waitForTimeout(500)
  console.log('desktop', JSON.stringify(await pg.evaluate(() => { const m = document.querySelector('[data-testid=career-main]'); return { cols: m ? getComputedStyle(m).gridTemplateColumns.split(' ').length : 0, over: document.documentElement.scrollWidth > document.documentElement.clientWidth } })))
  await pg.screenshot({ path: '/tmp/p56d.png' }); await b.close()
})()
