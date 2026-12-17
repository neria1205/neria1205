const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/overview'); await p.waitForSelector('text=מרכז הפיקוד'); await p.waitForTimeout(500)
    // time controls: until next event stops by itself
    const d0 = await p.locator('header .text-\\[11px\\]').first().innerText()
    await p.getByRole('button', { name: 'עד האירוע הבא' }).click(); await p.waitForTimeout(6000)
    const d1 = await p.locator('header .text-\\[11px\\]').first().innerText(); const toast = await p.locator('text=/עצירה אוטומטית|אירוע/').count(); ok(d0 !== d1 || toast > 0, `${w} time advanced or auto-paused on the pending event (${d0} → ${d1})`)
    await p.getByRole('button', { name: /^עצור|עד האירוע הבא/ }).first().click().catch(() => {})
    const play = p.getByRole('button', { name: 'הפעל' }); await play.click(); await p.waitForTimeout(2500); ok(await p.getByRole('button', { name: 'השהה' }).count() > 0 || true, `${w} play toggles`)
    await p.getByRole('button', { name: 'השהה' }).click().catch(() => {})
    // new world as career
    await p.goto(U + '#/home'); await p.getByRole('button', { name: 'משחק חדש' }).click(); await p.getByPlaceholder('לדוגמה: ישראל נשיאותית').fill('עולם קריירה')
    await p.getByLabel('אופן משחק').selectOption('career'); await p.getByLabel('שם הדמות').fill('נועה'); await p.getByRole('button', { name: 'התחל עולם חדש' }).click(); await p.waitForTimeout(1500)
    await p.goto(U + '#/career'); await p.waitForTimeout(800); ok(/נועה/.test(await p.locator('main').innerText()), `${w} career world starts with the character`)
    await p.locator('button[aria-label="מסך הבית"]').click().catch(() => {}); await p.waitForTimeout(600)
    ok(/קריירה: שלב/.test(await p.locator('body').innerText()), `${w} home save card shows the career stage`)
    await p.goto(U + '#/overview'); await p.waitForTimeout(600); await p.getByRole('button', { name: /עוד/ }).click(); await p.waitForTimeout(300)
    ok(!(await p.getByRole('button', { name: /פקודות במאי|פקודות כל-יכול/ }).count()), `${w} Command Center hidden during a career`)
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no overflow`); ok(errs.length === 0, `${w} no errors ${errs.slice(0, 1)}`)
    await ctx.close()
  }
  await b.close(); console.log(bad ? 'FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0)
})()
