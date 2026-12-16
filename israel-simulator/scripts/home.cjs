// Home screen + multi-world saves + persistence across reload
const { chromium } = require('playwright')
const URL = process.env.URL || 'http://127.0.0.1:4173/'
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
;(async () => {
  const b = await chromium.launch()
  for (const vp of [{ width: 393, height: 873 }, { width: 1360, height: 900 }]) {
    const ctx = await b.newContext({ viewport: vp, locale: 'he-IL' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    const t = `[${vp.width}] `
    await p.goto(URL); await p.getByRole('button', { name: 'המשך משחק' }).waitFor()
    ok(await p.locator('text=ראש הממשלה').first().isVisible() && await p.locator('text=גדי איזנקוט').count() > 0, t + 'home shows continue card with PM')
    let over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok(over <= 1, t + 'home no overflow ' + over)
    await p.getByRole('button', { name: 'המשך משחק' }).click(); await p.waitForSelector('text=מרכז הפיקוד')
    // change the world, then reload and continue: data must persist
    await p.goto(URL + '#/commands'); await p.getByLabel('פקודה בעברית').fill('קבע את אחוז החסימה ל-5'); await p.getByRole('button', { name: 'פרש פקודה' }).click(); await p.getByRole('button', { name: 'בצע', exact: true }).click(); await p.waitForTimeout(1200)
    await p.goto(URL); await p.reload(); await p.getByRole('button', { name: 'המשך משחק' }).waitFor(); await p.getByRole('button', { name: 'המשך משחק' }).click()
    await p.goto(URL + '#/settings'); await p.waitForTimeout(500); ok(await p.locator('input[type=number]').first().inputValue() === '5', t + 'state survives reload (threshold 5)')
    // new world via wizard
    await p.goto(URL + '#/home'); await p.getByRole('button', { name: 'משחק חדש' }).click(); await p.getByPlaceholder('לדוגמה: ישראל נשיאותית').pressSequentially('עולם בדיקה', { delay: 15 })
    ok(await p.getByPlaceholder('לדוגמה: ישראל נשיאותית').inputValue() === 'עולם בדיקה', t + 'typing in wizard keeps focus')
    await p.getByRole('radio', { name: /בחירות ריקות/ }).click(); await p.getByRole('button', { name: 'התחל עולם חדש' }).click(); await p.waitForSelector('text=מרכז הפיקוד', { timeout: 8000 })
    await p.goto(URL + '#/home'); await p.waitForTimeout(600)
    ok(await p.locator('article').count() >= 2, t + 'two independent worlds listed')
    ok(await p.locator('article:has-text("עולם בדיקה")').count() === 1, t + 'new world present')
    // threshold of the new world is default (independent of the first)
    // duplicate + delete needs confirmation
    await p.locator('article:has-text("עולם בדיקה")').getByRole('button', { name: 'שכפול' }).click(); await p.waitForTimeout(500)
    ok(await p.locator('article:has-text("עולם בדיקה (עותק)")').count() === 1, t + 'duplicate created')
    await p.locator('article:has-text("עולם בדיקה (עותק)")').getByRole('button', { name: 'מחיקה' }).click(); ok(await p.locator('text=למחוק את העולם השמור').isVisible(), t + 'delete asks confirmation')
    await p.getByRole('button', { name: 'מחיקה', exact: true }).last().click(); await p.waitForTimeout(500); ok(await p.locator('article:has-text("(עותק)")').count() === 0, t + 'deleted after confirm')
    ok(!errs.length, t + 'no errors ' + errs); await ctx.close()
  }
  await b.close(); console.log(fails ? 'FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0)
})()
