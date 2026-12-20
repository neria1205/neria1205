const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]')
    await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('law')
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
    let n = 0
    while (n < 14 && await p.getByTestId('decision-open').count() === 0) { await p.getByRole('button', { name: 'סיום החודש' }).click(); const c = p.getByRole('button', { name: 'סיים חודש' }); if (await c.count()) await c.click(); await p.waitForSelector('[data-testid=monthly-report]'); await p.getByRole('button', { name: /המשך לחודש הבא/ }).first().click().catch(() => {}); await p.waitForTimeout(300); n++ }
    ok(await p.getByTestId('decision-open').count() === 1, `${w} a decision event appeared after ${n} months`)
    await p.getByTestId('decision-open').click(); await p.waitForSelector('[data-testid=decision-modal]')
    await p.screenshot({ path: `${OUT}/63d-decision-${w}.png` })
    await p.getByLabel('התגובה שלך').fill('אני עומד מאחורי העבודה שלי, לא אשנה'); await p.getByRole('button', { name: 'שליחה' }).click(); await p.waitForSelector('[data-testid=decision-result]')
    ok(/תקיף/.test(await p.getByTestId('decision-result').innerText()), `${w} free text read as "תקיף"`)
    await p.screenshot({ path: `${OUT}/63d-result-${w}.png` })
    await p.getByTestId('decision-result').getByRole('button', { name: 'סגירה' }).click(); await p.waitForTimeout(200)
    ok(await p.getByTestId('decision-open').count() === 0, `${w} the card is gone after answering`)
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
