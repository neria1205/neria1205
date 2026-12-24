const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch(); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m) } }
  for (const [w, h] of [[360, 800], [412, 915]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, locale: 'he-IL' })
    await ctx.addInitScript(() => { window.__IS_TEST__ = true; localStorage.setItem('israel-intro-seen', '1') })
    const p = await ctx.newPage(); await p.goto('http://localhost:4173/#/home'); await p.getByTestId('start-career').click()
    await p.getByLabel('שם הדמות שלך').fill('נועה לוי'); await p.getByLabel('מפלגה', { exact: true }).selectOption({ index: 3 })
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=ceremony]'); await p.getByTestId('ceremony-skip').click(); await p.getByTestId('spot-dismiss').click().catch(() => {})
    await p.evaluate(() => { const s = window.__game; const g = structuredClone(s.getState().game); const c = g.government.coalitionPartyIds; if (c.includes(g.career.partyId)) g.government.coalitionPartyIds = c.filter(x => x !== g.career.partyId); s.setState({ game: g }) })
    await p.evaluate(() => { location.hash = '#/opposition' }); await p.waitForTimeout(600)
    ok(await p.getByTestId('gov-change').count() === 1, `${w} gov-change card`)
    ok(await p.locator('[data-testid^=stance-constructive-]').count() > 0, `${w} stance chips`)
    ok(await p.locator('input[type=checkbox]').count() === 0, `${w} no sandbox checkboxes`)
    const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 0, `${w} overflow ${o}`)
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await p.waitForTimeout(300)
    await p.screenshot({ path: `/tmp/p51-${w}.png` })
    await p.evaluate(() => { location.hash = '#/m-committees' }); await p.waitForTimeout(600)
    const t = await p.locator('body').innerText(); ok(!/חבר\/ה|מכהן\/ת/.test(t), `${w} slash gender in committees`); ok(!t.includes('הוועדה לא נמצאה'), `${w} not found text`)
    await ctx.close()
  }
  await b.close(); console.log(bad ? `FAILED ${bad}` : 'ALL PASS'); process.exit(bad ? 1 : 0)
})()
