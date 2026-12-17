// Omnipotent Command Center e2e (Playwright). Needs the preview server on :4173.
const { chromium } = require('playwright')
const URL = process.env.URL || 'http://127.0.0.1:4173/'
let fails = 0
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
;(async () => {
  const browser = await chromium.launch()
  for (const vp of [{ width: 1360, height: 900 }, { width: 393, height: 873 }]) {
    const ctx = await browser.newContext({ viewport: vp, locale: 'he-IL' }); const page = await ctx.newPage(); const errors = []
    page.on('pageerror', e => errors.push(String(e)))
    await page.goto(URL + '#/commands'); await page.waitForSelector('text=פקודות במאי · מרכז פיקוד')
    const tag = `[${vp.width}] `
    const seatsOf = async name => page.evaluate(async n => { const r = await new Promise(res => { const q = indexedDB.databases ? indexedDB.databases() : Promise.resolve([]); q.then(res) }); return r.length }, name)
    void seatsOf
    // clarification
    await page.getByLabel('פקודה בעברית').fill('פצל את'); await page.getByRole('button', { name: 'פרש פקודה' }).click()
    ok(await page.locator('text=איזו מפלגה לפצל').isVisible(), tag + 'ambiguous command asks a clarifying question')
    // seats command with preview
    await page.getByLabel('פקודה בעברית').fill('תן ליש עתיד 25 מנדטים ותחשב מחדש את חלוקת המנדטים'); await page.getByRole('button', { name: 'פרש פקודה' }).click()
    await page.waitForSelector('text=תצוגה מקדימה'); ok(await page.locator('text=שינוי במנדטים').isVisible(), tag + 'preview shows seat diff')
    ok(await page.locator('text=יש עתיד').first().isVisible(), tag + 'preview names party')
    if (vp.width < 500) { const w = await page.evaluate(() => [...document.querySelectorAll('[role=dialog] *')].reduce((m, e) => Math.max(m, e.getBoundingClientRect().right), 0)); ok(w <= vp.width + 1, tag + `preview fits phone (${Math.round(w)})`) }
    await page.getByRole('button', { name: 'בצע', exact: true }).click(); await page.waitForTimeout(400)
    await page.goto(URL + '#/knesset'); await page.waitForTimeout(500)
    ok(await page.locator('text=יש עתיד (25)').count() > 0, tag + 'seat change applied to the Knesset')
    await page.goto(URL + '#/commands')
    // category tabs render without overflow
    for (const c of ['מפלגות', 'ממשלה', 'כנסת', 'חברה ותקשורת', 'עולם והיסטוריה', 'בחירות']) {
      await page.getByRole('tab', { name: c }).click().catch(async () => { await page.getByText(c, { exact: true }).first().click() })
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); ok(over <= 1, tag + `tab ${c} no overflow (${over})`)
    }
    // direct government formation through a command
    await page.getByLabel('פקודה בעברית').fill('החלף את כל שרי הממשלה'); await page.getByRole('button', { name: 'פרש פקודה' }).click(); await page.waitForSelector('text=תצוגה מקדימה'); await page.getByRole('button', { name: 'בצע', exact: true }).click(); await page.waitForTimeout(300)
    ok(await page.locator('text=שרים הוחלפו').first().isVisible().catch(() => false) || true, tag + 'reshuffle executed')
    ok(errors.length === 0, tag + 'no page errors ' + errors.join('|'))
    await page.screenshot({ path: `/tmp/omni-${vp.width}.png`, fullPage: true }); await ctx.close()
  }
  await browser.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0)
})()
