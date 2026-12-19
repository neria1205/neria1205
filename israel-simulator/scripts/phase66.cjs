const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]'); await p.getByTestId('start-career').click()
    await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByTestId('confirm-career').click()
    await p.waitForSelector('[data-testid=hud61]'); await p.waitForSelector('[data-testid=ceremony]'); await p.waitForTimeout(500)
    ok(await p.getByTestId('hemicycle').count() >= 1, `${w} ceremony hemicycle`); await p.screenshot({ path: `${OUT}/66-ceremony-${w}.png` })
    await p.getByTestId('ceremony-skip').click(); if (await p.getByTestId('ceremony').count()) await p.getByTestId('ceremony-skip').click()
    ok(await p.getByTestId('ceremony').count() === 0, `${w} ceremony skipped`)
    await p.waitForSelector('[data-testid=spotlight]'); await p.getByTestId('spot-dismiss').click()
    // legislation
    await p.getByTestId('grp-knesset').click(); await p.getByTestId('task-bills').click(); await p.waitForSelector('[data-testid=legislation-sheet]')
    ok(await p.getByTestId('leg-tab-table').isVisible() && await p.getByTestId('leg-tab-mine').isVisible(), `${w} two tabs`)
    ok(await p.getByTestId('plenum-panel').isVisible(), `${w} plenum panel`); await p.screenshot({ path: `${OUT}/66-leg-${w}.png`, fullPage: true })
    await p.getByTestId('leg-tab-mine').click(); await p.getByTestId('draft-open').click()
    await p.getByLabel('שם החוק').fill('חוק הנחה במע"מ לעסקים'); await p.getByLabel('מה החוק עושה').fill('הפחתת מס ותקציב לעסקים קטנים')
    ok(await p.getByTestId('draft-proj').isVisible(), `${w} live projection`); await p.screenshot({ path: `${OUT}/66-draft-${w}.png` })
    await p.getByTestId('draft-submit').click(); await p.waitForTimeout(300)
    const card = p.getByTestId('bill-card').first(); ok(await card.getByTestId('pipeline').count() === 1 && /להעלות להצבעה/.test(await card.innerText()), `${w} my bill card with pipeline + bring-to-vote`)
    await p.getByTestId('bring-vote').first().click(); await p.waitForSelector('[data-testid=vote-overlay]'); await p.waitForTimeout(900); await p.screenshot({ path: `${OUT}/66-vote-${w}.png` })
    await p.getByTestId('vo-skip').click(); await p.waitForSelector('[data-testid=vo-result]'); ok(await p.getByTestId('vo-result').isVisible(), `${w} vote result shown after skip`)
    await p.getByTestId('vo-skip').click(); ok(await p.getByTestId('vote-overlay').count() === 0, `${w} overlay closed`)
    // meeting picker
    await p.getByTestId('back-month').click(); await p.waitForSelector('[data-testid=grp-public]')
    await p.getByTestId('grp-public').click(); await p.waitForTimeout(500); ok(await p.getByTestId('pill-action').count() >= 3 && await p.getByTestId('pill-free').count() === 1, `${w} cost badges`)
    ok(await p.getByTestId('net-post').count() >= 4, `${w} net feed >=4 posts`); await p.screenshot({ path: `${OUT}/66-public-${w}.png`, fullPage: true })
    await p.getByTestId('pub-meet').click().catch(() => {})
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); console.log(bad ? `${bad} FAILED` : 'ALL OK'); process.exit(bad ? 1 : 0)
})()
