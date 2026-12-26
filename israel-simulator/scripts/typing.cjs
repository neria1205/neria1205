// Regression: typing in a dialog input keeps focus (no keyboard dismissal after each character)
const { chromium } = require('playwright')
const URL = process.env.URL || 'http://127.0.0.1:4173/'
;(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 393, height: 873 }, locale: 'he-IL' })).newPage()
  await p.goto(URL + '#/government'); await p.waitForSelector('text=משרד')
  await p.getByRole('button', { name: 'שינוי שם' }).first().click().catch(async () => { await p.locator('button[aria-label*="שם"], button:has(svg.lucide-pencil)').first().click() })
  const inp = p.locator('[role=dialog] input').first(); await inp.waitFor()
  await inp.fill(''); await inp.pressSequentially('משרד חדש לבדיקה', { delay: 30 })
  const val = await inp.inputValue(); const focused = await p.evaluate(() => document.activeElement?.tagName)
  const ok = val.endsWith('משרד חדש לבדיקה') && focused === 'INPUT'; console.log(ok ? 'PASS typing keeps focus' : `FAIL val=${val} focused=${focused}`); await b.close(); process.exit(ok ? 0 : 1)
})()
