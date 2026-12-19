const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'
;(async () => {
  const b = await chromium.launch(); let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
    await p.goto(U + '#/home'); await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה כהן'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByTestId('confirm-career').click()
    await p.waitForSelector('[data-testid=ceremony]'); await p.getByTestId('ceremony-skip').click(); if (await p.getByTestId('ceremony').count()) await p.getByTestId('ceremony-skip').click()
    await p.waitForSelector('[data-testid=spotlight]'); await p.getByTestId('spot-dismiss').click()
    await p.getByRole('button', { name: /סיום החודש/ }).click(); await p.getByRole('button', { name: 'סיים חודש' }).click().catch(() => {})
    await p.waitForSelector('[data-testid=vote-overlay], [data-testid=monthly-report]', { timeout: 20000 })
    const ov = await p.getByTestId('vote-overlay').count() > 0; ok(true, `${w} month end -> ${ov ? 'vote overlay' : 'report'}`)
    let n = 0; while (await p.getByTestId('vote-overlay').count() && n++ < 3) { await p.getByTestId('vo-skip').click(); await p.getByTestId('vo-skip').click() }
    await p.waitForSelector('[data-testid=monthly-report]'); ok(true, `${w} report after overlays`)
    ok(errs.length === 0, `${w} no errors ${errs.join('|').slice(0, 150)}`); await ctx.close()
  }
  await b.close(); console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad)
})()
