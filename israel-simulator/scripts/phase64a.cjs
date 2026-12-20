const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]')
    await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('media')
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
    await p.getByTestId('grp-public').click(); await p.waitForTimeout(300)
    for (const t of ['pub-meet', 'pub-social', 'pub-interview', 'tour-open']) ok(await p.getByTestId(t).count() === 1, `${w} menu row ${t}`)
    // social
    await p.getByTestId('pub-social').click(); await p.waitForSelector('[data-testid=social-sheet]')
    ok(await p.locator('[data-testid^=net-]').count() === 4, `${w} four networks`)
    await p.getByTestId('net-tiktok').click(); await p.waitForTimeout(150)
    await p.screenshot({ path: `${OUT}/64a-social-${w}.png` })
    await p.getByTestId('social-post').click(); await p.waitForTimeout(500)
    ok(await p.locator('[data-testid=social-sheet]').count() === 0, `${w} social sheet closes after post`)
    // interview
    await p.getByTestId('pub-interview').click(); await p.waitForSelector('[data-testid=interview-sheet]')
    ok(await p.locator('[data-testid^=iv-]').count() >= 1, `${w} big channels listed`)
    ok(await p.locator('[data-testid^=tone-]').count() === 3, `${w} three tones`)
    await p.screenshot({ path: `${OUT}/64a-interview-${w}.png` })
    await p.locator('[data-testid^=iv-]').first().click(); await p.getByTestId('tone-calm').click(); await p.getByTestId('interview-go').click(); await p.waitForTimeout(500)
    ok(await p.locator('[data-testid=interview-sheet]').count() === 0, `${w} interview sheet closes`)
    // tour
    await p.getByTestId('tour-open').click(); await p.waitForSelector('[data-testid=tour-sheet]')
    ok(await p.locator('[data-testid=tour-regions]').count() === 1, `${w} regions tab default`)
    await p.getByTestId('tour-tab-site').click(); await p.waitForSelector('[data-testid=tour-sites]')
    ok(await p.locator('[data-testid^=site-]').count() >= 8, `${w} sites listed`)
    await p.screenshot({ path: `${OUT}/64a-sites-${w}.png` })
    ok(await p.getByTestId('site-v-def-iai').isDisabled(), `${w} IAI locked at start`)
    const small = await p.evaluate(() => [...document.querySelectorAll('[data-testid^=site-],[data-testid^=tour-tab]')].filter(e => e.getBoundingClientRect().height < 40).length)
    ok(small === 0, `${w} tap targets >=40px`)
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
