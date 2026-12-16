// Event Control Center + character autonomy panel
const { chromium } = require('playwright')
const URL = process.env.URL || 'http://127.0.0.1:4173/'
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
;(async () => {
  const b = await chromium.launch()
  for (const vp of [{ width: 393, height: 873 }, { width: 1360, height: 900 }]) {
    const p = await (await b.newContext({ viewport: vp, locale: 'he-IL' })).newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); const t = `[${vp.width}] `
    await p.goto(URL + '#/storylines'); await p.getByRole('heading', { name: 'עלילות ואירועים' }).waitFor()
    await p.getByRole('button', { name: 'אירוע חדש' }).click(); await p.getByPlaceholder('לדוגמה: משבר הצעת התקציב').pressSequentially('משבר בדיקה', { delay: 15 })
    ok(await p.getByPlaceholder('לדוגמה: משבר הצעת התקציב').inputValue() === 'משבר בדיקה', t + 'typing keeps focus')
    await p.getByRole('button', { name: 'צור', exact: true }).click(); await p.waitForSelector('text=לחץ העלילה'); ok(true, t + 'custom event created')
    await p.getByRole('button', { name: 'שליטה מלאה' }).first().click(); ok(await p.locator('text=בשליטת השחקן').count() > 0, t + 'player control mode')
    await p.getByRole('button', { name: 'עריכה' }).first().click(); await p.getByRole('button', { name: 'שמור', exact: true }).click()
    await p.getByRole('button', { name: 'דחייה' }).first().click(); await p.getByRole('button', { name: 'דחה', exact: true }).click(); await p.getByRole('tab', { name: /מתוזמנות/ }).click(); ok(await p.locator('text=מתוזמן ל-').count() > 0, t + 'delayed to scheduled')
    await p.getByRole('button', { name: 'הפעל עכשיו' }).first().click(); await p.getByRole('tab', { name: /פעילות/ }).click(); ok(await p.locator('text=לחץ העלילה').count() > 0, t + 'activated now')
    await p.getByRole('button', { name: 'מחיקה' }).first().click(); await p.getByRole('button', { name: 'מחק', exact: true }).last().click(); await p.waitForTimeout(300); ok(await p.locator('text=משבר בדיקה').count() === 0, t + 'deleted')
    let over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok(over <= 1, t + 'storylines no overflow ' + over)
    // autonomy panel
    await p.getByRole('button', { name: 'מצב ארכיטקט' }).click(); await p.waitForTimeout(1200)
    await p.goto(URL + '#/politicians'); await p.waitForSelector('text=אוטונומיה ושליטה בדמות')
    await p.getByRole('radio', { name: /בשליטתי/ }).click(); await p.waitForTimeout(200); ok(await p.getByRole('radio', { name: /בשליטתי/ }).getAttribute('aria-checked') === 'true', t + 'autonomy mode switched')
    await p.getByRole('button', { name: 'סכסוך עם ראש הממשלה' }).click(); await p.goto(URL + '#/storylines'); await p.waitForSelector('text=בסכסוך עם ראש הממשלה'); ok(true, t + 'forced action created storyline')
    over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok(over <= 1, t + 'no overflow after ' + over)
    await p.goto(URL + '#/politicians'); over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok(over <= 1, t + 'politicians no overflow ' + over)
    ok(!errs.length, t + 'no errors ' + errs)
  }
  await b.close(); console.log(fails ? 'FAILED' : 'ALL PASSED'); process.exit(fails ? 1 : 0)
})()
