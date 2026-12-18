const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
const NAV = 'nav[aria-label="ניווט מהיר"]'
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]'); await p.getByLabel('אישור תנאים').check()
    await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע').selectOption('law')
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
    let got = false
    for (let m = 0; m < 6 && !got; m++) {
      await p.locator(NAV).getByText('אנשים', { exact: true }).click(); await p.waitForTimeout(250)
      await p.getByRole('button', { name: /^שיחה עם/ }).first().click(); await p.waitForSelector('[data-testid=chat-thread]')
      await p.getByLabel('הודעה').fill('אשמח לתמיכה שלך בחוק שלי'); await p.getByRole('button', { name: 'שלח' }).click(); await p.waitForTimeout(500)
      got = await p.getByTestId('proposals').count() > 0
      if (!got) { await p.locator(NAV).getByText('החודש שלי', { exact: true }).click().catch(() => {}); await p.getByRole('button', { name: 'סיום החודש' }).first().click(); const conf = p.getByRole('button', { name: 'סיים חודש' }); if (await conf.count()) await conf.click(); await p.waitForTimeout(400); const next = p.getByRole('button', { name: 'המשך לחודש הבא' }); if (await next.count()) await next.click(); await p.waitForTimeout(300) }
    }
    ok(got, `${w} a proposal card appears after asking for support`)
    if (got) {
      ok(/אינה מובטחת/.test(await p.getByTestId('proposals').innerText()), `${w} states the outcome is not guaranteed`)
      await p.screenshot({ path: `${OUT}/chatC-${w}.png` })
      await p.getByRole('button', { name: 'אישור ופגישה' }).first().click(); await p.waitForTimeout(300)
      await p.getByRole('button', { name: 'אישור ופגישה' }).last().click(); await p.waitForTimeout(500)
      ok(await p.getByTestId('proposal-result').count() === 1, `${w} meeting result shown after confirming`)
      await p.screenshot({ path: `${OUT}/chatC2-${w}.png` })
    }
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
