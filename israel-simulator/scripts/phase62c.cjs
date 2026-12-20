const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]')
    ok(await p.getByLabel('אישור תנאים').count() === 0, `${w} no terms checkbox`)
    ok(/סאטירי ובדיוני/.test(await p.getByTestId('disclaimer-top').innerText()), `${w} disclaimer shown as text`)
    ok(await p.getByTestId('start-career').isEnabled(), `${w} start enabled without confirmation`)
    await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('law')
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
    await p.goto(U + '#/parties'); await p.waitForTimeout(700)
    ok(await p.getByTestId('office-locked').count() >= 1, `${w} party office locked for a non-leader`)
    ok(!/חדר מלחמה/.test(await p.locator('main').innerText()), `${w} old name gone`)
    await p.screenshot({ path: `${OUT}/62c-parties-${w}.png` })
    await p.goto(U + '#/economy'); await p.waitForTimeout(700)
    ok(await p.getByTestId('govern-locked').count() >= 1, `${w} economy actions locked for a non-minister`)
    await p.screenshot({ path: `${OUT}/62c-economy-${w}.png` })
    await p.goto(U + '#/government'); await p.waitForTimeout(700)
    ok(await p.getByTestId('cabinet-locked').count() === 1 && await p.getByRole('button', { name: 'צור' }).isDisabled(), `${w} cabinet editing locked for a backbencher`)
    await p.screenshot({ path: `${OUT}/62c-gov-${w}.png` })
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
