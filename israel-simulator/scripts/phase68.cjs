const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'
;(async () => {
  const b = await chromium.launch(); let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
    await p.goto(U + '#/home'); await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה כהן'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByTestId('confirm-career').click()
    await p.waitForSelector('[data-testid=ceremony]'); await p.getByTestId('ceremony-skip').click(); if (await p.getByTestId('ceremony').count()) await p.getByTestId('ceremony-skip').click()
    await p.waitForSelector('[data-testid=spotlight]'); await p.getByTestId('spot-dismiss').click()
    await p.goto(U + '#/government'); await p.waitForSelector('[data-testid=gov24]'); await p.getByTestId('tile-cabinet').click()
    ok(await p.getByTestId('min-card').count() === 24, `${w} 24 ministry cards`)
    await p.getByTestId('cat-sec').click(); const n = await p.getByTestId('min-card').count(); ok(n > 0 && n < 24, `${w} category filter (${n})`)
    await p.getByTestId('cat-all').click(); await p.getByTestId('gov-search').fill('האוצר'); ok(await p.getByTestId('min-card').count() >= 1, `${w} search`)
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${w} no horizontal overflow`)
    await p.screenshot({ path: `test-results/phase68-${w}-roster.png` })
    await p.getByTestId('gov-back').click(); ok(/לשרים ורה/.test(await p.getByTestId('tile-desk').innerText()), `${w} MK desk locked`)
    await p.screenshot({ path: `test-results/phase68-${w}-desk.png` })
    ok(errs.length === 0, `${w} no errors ${errs.join('|').slice(0, 200)}`); await ctx.close()
  }
  await b.close(); console.log(bad ? 'FAILED' : 'ALL OK'); process.exit(bad)
})()
