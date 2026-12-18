const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
const NAV = 'nav[aria-label="ניווט מהיר"]'
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]'); await p.getByLabel('אישור תנאים').check()
    await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע').selectOption('law')
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(600)
    await p.getByTestId('open-studio').click(); await p.waitForSelector('[data-testid=career-studio]')
    ok(await p.getByTestId('studio-back').count() === 1, `${w} studio with a clear "back to player mode"`)
    // economy
    const infl = p.getByTestId('s-inflation'); await infl.locator('input[type=range]').fill('9'); await infl.getByRole('button', { name: 'החל' }).click(); await p.waitForTimeout(300)
    ok(/9/.test(await p.getByTestId('s-inflation').innerText()), `${w} economy change applied`)
    await p.screenshot({ path: `${OUT}/62b-studio-${w}.png` })
    for (const [tab, id] of [['ביטחון', 'studio-security'], ['יחסי חוץ', 'studio-foreign'], ['פוליטיקה', 'studio-politics'], ['אירועים', 'studio-events'], ['חדשות', 'studio-news']]) {
      await p.getByRole('tab', { name: tab }).or(p.getByRole('button', { name: tab, exact: true })).first().click(); await p.waitForTimeout(250)
      ok(await p.getByTestId(id).count() === 1, `${w} tab ${tab}`)
    }
    await p.getByLabel('כותרת', { exact: true }).fill('כותרת בדיונית לבדיקת הסטודיו'); await p.getByRole('button', { name: 'פרסום הכותרת' }).click(); await p.waitForTimeout(300)
    await p.getByRole('tab', { name: 'אירועים' }).click(); await p.getByRole('button', { name: 'גל מחאה' }).click(); await p.waitForTimeout(300)
    await p.screenshot({ path: `${OUT}/62b-events-${w}.png` })
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    const small = await p.evaluate(() => [...document.querySelectorAll('main button, nav button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 28 }).length); ok(small === 0, `${w} no tiny buttons (${small})`)
    await p.getByTestId('studio-back').click(); await p.waitForSelector('[data-testid=month-tasks]')
    ok(await p.locator('[data-testid=career-studio]').count() === 0, `${w} back in player mode (career hub)`)
    ok(/קריירה מבוימת/.test(await p.locator('main').innerText()), `${w} career marked as directed`)
    await p.locator(NAV).getByText('חדשות', { exact: true }).click(); await p.waitForTimeout(500)
    ok(/כותרת בדיונית לבדיקת הסטודיו/.test(await p.locator('main').innerText()), `${w} injected headline shows in the news`)
    await p.locator(NAV).getByText('החודש שלי', { exact: true }).click(); await p.getByRole('button', { name: 'סיום החודש' }).click(); const c = p.getByRole('button', { name: 'סיים חודש' }); if (await c.count()) await c.click()
    await p.waitForSelector('[data-testid=monthly-report]'); ok(true, `${w} the career continues after the studio`)
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
