const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
const NAV = 'nav[aria-label="ניווט מהיר"]'
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]')
    ok(await p.getByTestId('weekly-open').isDisabled(), `${w} weekly locked until terms accepted`)
    await p.getByLabel('אישור תנאים').check(); await p.getByTestId('weekly-open').click()
    ok(await p.getByTestId('weekly-modal').count() === 1, `${w} weekly modal`)
    ok(/W\d\d/.test(await p.getByTestId('weekly-modal').innerText()) || /W\d\d/.test(await p.locator('[role=dialog]').innerText()), `${w} shows the ISO week`)
    ok(/12 חודשים/.test(await p.getByTestId('weekly-modal').innerText()), `${w} shows length`)
    await p.screenshot({ path: `${OUT}/61e-weekly-${w}.png` })
    await p.getByTestId('weekly-start').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
    ok(/אתגר 20\d\d-W\d\d · חודש 1\/12/.test(await p.locator('main').innerText()), `${w} weekly progress in the title`)
    for (let m = 0; m < 40 && await p.getByTestId('ending-card').count() === 0; m++) {
      await p.locator(NAV).getByText('החודש שלי', { exact: true }).click().catch(() => {})
      if (await p.getByTestId('el-campaign').count() || await p.getByTestId('el-night').count() || await p.getByTestId('el-formation').count()) { const sk = p.getByRole('button', { name: /דלגו עד אחרי הבחירות/ }); if (await sk.count()) await sk.click(); else { const e = p.getByRole('button', { name: /סיום חודש|סיום הקמפיין/ }); if (await e.count()) { await e.first().click(); const c = p.getByRole('button', { name: 'סיים חודש' }); if (await c.count()) await c.click() } const n = p.getByRole('button', { name: /אישור התוצאות/ }); if (await n.count()) await n.click(); const f = p.getByRole('button', { name: 'הקמת הממשלה' }); if (await f.count()) await f.click().catch(() => {}) } await p.waitForTimeout(250); continue }
      await p.getByRole('button', { name: 'סיום החודש' }).first().click(); const conf = p.getByRole('button', { name: 'סיים חודש' }); if (await conf.count()) await conf.click()
      await p.waitForTimeout(250); const next = p.getByRole('button', { name: 'המשך לחודש הבא' }); if (await next.count()) await next.click(); await p.waitForTimeout(100)
    }
    await p.locator(NAV).getByText('החודש שלי', { exact: true }).click().catch(() => {}); await p.waitForTimeout(400)
    ok(await p.getByTestId('ending-card').count() === 1, `${w} the weekly ends with the ending card`)
    ok(/^\d+$/.test((await p.getByTestId('weekly-score').innerText()).trim()), `${w} score shown`)
    await p.screenshot({ path: `${OUT}/61e-ending-${w}.png`, fullPage: true })
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem('israel-sim-weekly-history') || '[]').length === 1), `${w} personal history recorded`)
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]'); await p.getByLabel('אישור תנאים').check(); await p.getByTestId('weekly-open').click()
    ok(/השיא האישי השבוע[\s\S]*\d+/.test(await p.getByTestId('weekly-modal').innerText()), `${w} history shown on reopening`)
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    ok(errs.length === 0, `${w} no page errors ${errs.slice(0, 2)}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
