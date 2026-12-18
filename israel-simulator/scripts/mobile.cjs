// Mobile viewport check. Usage: npx vite preview --port 4173 & node scripts/mobile.cjs
const { chromium } = require('playwright')
const URL = process.env.URL || 'http://127.0.0.1:4173/'
const SHOTS = process.env.SHOTS || '/tmp/mobile-shots'; require('fs').mkdirSync(SHOTS, { recursive: true })
const MODES = ['blank', 'gov38']
const SIZES = [[360, 800], [384, 854], [393, 873], [412, 915], [440, 956], [1360, 900]]
const PAGES = ['overview', 'knesset', 'parties', 'government', 'politics', 'coalition', 'elections', 'settings', 'opposition', 'media', 'economy', 'security', 'history', 'commands', 'politicians', 'storylines', 'legislation']
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
;(async () => {
  const browser = await chromium.launch()
  for (const mode of MODES) for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: w < 600, hasTouch: w < 600, locale: 'he-IL' })
    const page = await ctx.newPage(); const errs = []
    page.on('pageerror', e => errs.push(String(e)))
    await page.addInitScript(m => { if (m === 'blank') localStorage.setItem('israel-start', 'blank') }, mode)
    await page.goto(URL + '#/overview'); await page.waitForSelector('text=מרכז הפיקוד')
    for (const p of PAGES) {
      await page.evaluate(r => { location.hash = '#/' + r }, p); await page.waitForTimeout(250)
      const over = await page.evaluate(() => { let bad = ''; const W = document.documentElement.clientWidth
        document.querySelectorAll('main *').forEach(e => { const r = e.getBoundingClientRect(); if (!bad && r.width > 0 && (r.right > W + 2 || r.left < -2) && !e.closest('.overflow-x-auto') && !e.closest('.chip-scroll') && !e.closest('[role=tablist]') && !e.closest('svg') && !e.closest('[role=listbox]')) bad = e.tagName + '.' + String(e.className).slice(0, 40) })
        return (document.documentElement.scrollWidth - W > 1 ? 'DOC ' : '') + bad })
      ok(!over, `${mode} ${w}x${h} ${p} no horizontal overflow ${over}`)
    }
    {
      await page.evaluate(() => { location.hash = '#/parties' }); await page.waitForTimeout(300)
      await page.getByRole('button', { name: /לשכת המפלגה/ }).click(); await page.waitForTimeout(300)
      for (const tab of ['הנהגה', 'חברים', 'אגפים', 'אסטרטגיה', 'פוליטיקה פנימית']) {
        await page.getByRole('tab', { name: tab }).click(); await page.waitForTimeout(150)
        const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        ok(o <= 1, `${w}x${h} war room tab ${tab} no overflow (${o})`)
      }
      await page.screenshot({ path: `${SHOTS}/${w}-warroom.png` })
    }
    {
      await page.evaluate(() => { location.hash = '#/coalition' }); await page.waitForTimeout(300)
      const el = await page.evaluate(() => { let bad = ''; const W = document.documentElement.clientWidth; document.querySelectorAll('main *').forEach(e => { const r = e.getBoundingClientRect(); if (!bad && r.width > 0 && (r.right > W + 2 || r.left < -2) && !e.closest('.overflow-x-auto') && !e.closest('.chip-scroll') && !e.closest('[role=tablist]')) bad = e.tagName + '.' + String(e.className).slice(0, 40) }); return bad })
      ok(!el, `${w}x${h} coalition content within viewport ${el}`)
    }
    if (w < 600) {
      await page.evaluate(() => { location.hash = '#/knesset' }); await page.waitForTimeout(300)
      const tile = page.locator('[role=listitem]').first(); await tile.click()
      ok(await page.getByText('נתונים מאומתים').isVisible(), `${w} member sheet opens`)
      const box = await tile.boundingBox(); ok(box && box.width >= 40, `${w} tile >=40px (${box && box.width})`)
      await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/${w}-member.png` })
    }
    ok(errs.length === 0, `${w}x${h} no runtime errors ${errs[0] || ''}`)
    await ctx.close()
  }
  await browser.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0)
})()
