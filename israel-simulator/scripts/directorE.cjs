const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    const T = async () => await p.locator('body').innerText()
    await p.goto(U + '#/overview'); await p.waitForTimeout(800)
    const quick = p.getByRole('button', { name: 'התחל עם הממשלה ה-38' }); if (await quick.count()) { await quick.click(); await p.waitForTimeout(600) }
    await p.goto(U + '#/director'); await p.waitForTimeout(900)
    // dissolve the Knesset from the commands page
    await p.goto(U + '#/commands'); await p.waitForTimeout(600)
    await p.getByRole('button', { name: /פזר את הכנסת ופתח בחירות/ }).first().click(); await p.getByRole('button', { name: 'פזר', exact: true }).click(); await p.waitForTimeout(600)
    await p.goto(U + '#/director'); await p.waitForTimeout(900)
    ok(await p.getByTestId('el-campaign').count() === 1, `${w} election milestone opens`)
    ok(await p.getByTestId('el-stepper').count() === 1 && /הכנה/.test(await T()), `${w} stage stepper`)
    ok(/פעולות:\s*5\/5/.test(await T()), `${w} 5 campaign actions`)
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${w} no horizontal overflow (campaign)`)
    await p.screenshot({ path: `${OUT}/dirE-campaign-${w}.png`, fullPage: true })
    await p.locator('button.text-start', { hasText: 'פריימריז' }).first().click(); ok(/סיכוי:/.test(await T()), `${w} chance shown`)
    await p.getByRole('button', { name: 'בצע', exact: true }).last().click(); await p.waitForTimeout(400)
    ok(/פעולות:\s*4\/5/.test(await T()), `${w} budget decreased`)
    ok(await p.getByText('בוצע החודש').count() === 1, `${w} done list`)
    ok(/אינו מייצג את האנשים האמיתיים/.test(await T()), `${w} disclaimer`)
    for (let m = 0; m < 6 && await p.getByTestId('el-campaign').count(); m++) {
      await p.getByRole('button', { name: /סיום חודש|סיום הקמפיין/ }).click(); const c = p.getByRole('button', { name: 'סיים חודש' }); if (await c.count()) await c.click(); await p.waitForTimeout(900)
      if (m === 0) { ok(/סיכום: /.test(await T()) && /מה עשו המתחרים/.test(await T()), `${w} month report with rival moves`); await p.screenshot({ path: `${OUT}/dirE-report-${w}.png`, fullPage: true }) }
    }
    ok(await p.getByTestId('el-night').count() === 1, `${w} election night`)
    await p.getByRole('button', { name: 'הצג הכול' }).click(); await p.waitForTimeout(300)
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${w} no horizontal overflow (night)`)
    await p.screenshot({ path: `${OUT}/dirE-night-${w}.png`, fullPage: true })
    await p.getByRole('button', { name: /אישור התוצאות/ }).click(); await p.waitForTimeout(700)
    ok(await p.getByTestId('el-formation').count() === 1, `${w} formation stage`)
    ok(await p.getByTestId('el-party').count() >= 3, `${w} negotiation party cards`)
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${w} no horizontal overflow (formation)`)
    await p.screenshot({ path: `${OUT}/dirE-formation-${w}.png`, fullPage: true })
    await p.getByRole('button', { name: 'הצעת קואליציה' }).first().click(); ok(/סיכוי:/.test(await T()), `${w} invite chance`)
    await p.getByRole('button', { name: 'בצע', exact: true }).last().click(); await p.waitForTimeout(400)
    ok(/בוצע בסבב/.test(await T()), `${w} negotiation result`)
    const fin = p.getByRole('button', { name: 'הקמת הממשלה' }); const mino = p.getByLabel(/ממשלת מיעוט/); if (await mino.count()) await mino.check()
    await fin.click(); await p.waitForTimeout(900)
    ok(await p.getByTestId('el-formation').count() === 0 && /סיכום מחזור הבחירות/.test(await T()), `${w} back to the monthly loop with election summary`)
    ok(/חודש \d+/.test(await T()), `${w} month page`)
    await p.screenshot({ path: `${OUT}/dirE-after-${w}.png`, fullPage: true })
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
