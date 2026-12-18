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
    await p.getByTestId('grp-ach').click(); await p.getByTestId('tracks-card').waitFor({ timeout: 5000 }).catch(() => {})
    ok(await p.getByTestId('tracks-card').count() === 1, `${w} tracks card in achievements`)
    await p.getByTestId('back-month').click()
    // play months until the world calls an election (about 16 months in this seed)
    for (let m = 0; m < 30 && await p.getByTestId('el-campaign').count() === 0; m++) {
      await p.locator(NAV).getByText('החודש שלי', { exact: true }).click().catch(() => {})
      await p.getByRole('button', { name: 'סיום החודש' }).first().click()
      const conf = p.getByRole('button', { name: 'סיים חודש' }); if (await conf.count()) await conf.click()
      await p.waitForSelector('[data-testid=monthly-report]'); await p.getByRole('button', { name: 'המשך לחודש הבא' }).click(); await p.waitForTimeout(150)
    }
    await p.locator(NAV).getByText('החודש שלי', { exact: true }).click().catch(() => {}); await p.waitForTimeout(400)
    const inEl = await p.getByTestId('el-campaign').count()
    ok(inEl === 1, `${w} the month tab becomes the election milestone`)
    if (inEl) {
      ok(await p.getByTestId('slot-card').count() === 1, `${w} list-slot card visible`)
      await p.screenshot({ path: `${OUT}/61d-campaign-${w}.png`, fullPage: true })
      const before = await p.getByTestId('slot-card').innerText()
      await p.getByRole('button', { name: /מאבק על מקום ברשימה/ }).click(); await p.getByRole('button', { name: 'בצע' }).click(); await p.waitForTimeout(400)
      ok(/בוצע החודש/.test(await p.locator('main').innerText()), `${w} action recorded`)
      ok(/נותרו/.test(await p.locator('main').innerText()), `${w} actions counter`)
      const small = await p.evaluate(() => [...document.querySelectorAll('main button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 28 }).length); ok(small === 0, `${w} no tiny buttons (${small})`)
      ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
      ok(await p.getByRole('button', { name: 'סיום החודש' }).first().isDisabled(), `${w} HUD end-month disabled during elections`)
      for (let i = 0; i < 8 && await p.getByTestId('el-night').count() === 0; i++) { const e = p.getByRole('button', { name: /סיום חודש|סיום הקמפיין/ }); await e.first().click(); const c = p.getByRole('button', { name: 'סיים חודש' }); if (await c.count()) await c.click(); await p.waitForTimeout(300) }
      ok(await p.getByTestId('el-night').count() === 1, `${w} election night reached`)
      await p.getByRole('button', { name: /אישור התוצאות/ }).click(); await p.waitForTimeout(600)
      ok(await p.getByTestId('el-campaign').count() === 0 && await p.getByTestId('el-night').count() === 0, `${w} back to the monthly loop after the government forms`)
      await p.screenshot({ path: `${OUT}/61d-after-${w}.png`, fullPage: true })
    }
    // ending
    await p.locator(NAV).getByText('החודש שלי', { exact: true }).click(); await p.waitForTimeout(300)
    await p.getByTestId('grp-moves').click().catch(() => {}); await p.waitForTimeout(500)
    const retire = p.getByRole('button', { name: /פרישה/ }).first()
    if (await retire.count() && !(await retire.isDisabled())) {
      await retire.click(); await p.waitForTimeout(500)
      ok(await p.getByTestId('ending-card').count() === 1, `${w} ending card after retiring`)
      ok(/המשחק סאטירי/.test(await p.getByTestId('ending-card').innerText()), `${w} disclaimer on the ending`)
      await p.screenshot({ path: `${OUT}/61d-ending-${w}.png`, fullPage: true })
      ok(await p.getByRole('button', { name: 'שיתוף התוצאה' }).count() === 1, `${w} share button`)
    } else ok(false, `${w} retire button available`)
    ok(errs.length === 0, `${w} no page errors ${errs.slice(0, 2)}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
