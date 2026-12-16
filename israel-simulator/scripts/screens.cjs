// Phase 7: a screenshot of every section at phone width into test-results/, plus overflow / error / accessibility checks.
const { chromium } = require('playwright')
const ROUTES = ['overview', 'knesset', 'government', 'parties', 'politics', 'career', 'legislation', 'storylines', 'elections', 'coalition', 'opposition', 'politicians', 'economy', 'security', 'nation', 'media', 'history', 'architect', 'commands', 'settings']
;(async () => {
  const b = await chromium.launch(); let bad = 0
  for (const w of [360, 412]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, deviceScaleFactor: 1, locale: 'he-IL' }); const p = await ctx.newPage(); const errs = []
    p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
    await p.goto('http://127.0.0.1:4173/#/overview'); await p.waitForTimeout(1200)
    const lang = await p.evaluate(() => [document.documentElement.lang, document.documentElement.dir]); if (lang[0] !== 'he' || lang[1] !== 'rtl') { bad++; console.log('FAIL html lang/dir', lang) }
    for (const r of ROUTES) {
      await p.goto('http://127.0.0.1:4173/#/' + r); await p.waitForTimeout(650)
      const res = await p.evaluate(() => {
        const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' }
        const name = e => (e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.textContent || e.getAttribute('title') || '').trim()
        const noName = [...document.querySelectorAll('button,a[href],[role=button],[role=tab]')].filter(vis).filter(e => !name(e)).length
        const noLabel = [...document.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(vis).filter(e => !(e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.id && document.querySelector(`label[for="${e.id}"]`) || e.closest('label') || e.getAttribute('title'))).length
        const small = [...document.querySelectorAll('button,[role=tab]')].filter(vis).filter(e => { const r = e.getBoundingClientRect(); return r.height < 28 || r.width < 28 }).length
        const noAlt = [...document.querySelectorAll('img')].filter(e => !e.hasAttribute('alt')).length
        return { over: document.documentElement.scrollWidth > innerWidth, noName, noLabel, small, noAlt, main: !!document.querySelector('main') }
      })
      await p.screenshot({ path: `test-results/${r}-${w}.png`, fullPage: false })
      const issues = []; if (res.over) issues.push('overflow'); if (res.noName) issues.push(`${res.noName} buttons without name`); if (res.noLabel) issues.push(`${res.noLabel} fields without label`); if (res.noAlt) issues.push('img without alt'); if (res.small) issues.push(`${res.small} tiny targets`); if (!res.main) issues.push('no main')
      if (issues.length) { bad++; console.log(`FAIL ${w} ${r}: ${issues.join(', ')}`) }
    }
    if (errs.length) { bad++; console.log(w, 'errors', errs.slice(0, 3)) }
    await ctx.close()
  }
  await b.close(); console.log(bad ? `FAILED (${bad})` : 'ALL PASSED'); process.exit(bad ? 1 : 0)
})()
