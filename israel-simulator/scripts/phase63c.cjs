const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
const NAV = 'nav[aria-label="ניווט מהיר"]'
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]')
    await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('media')
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
    await p.getByTestId('grp-public').click(); await p.waitForTimeout(300)
    await p.getByTestId('tour-open').click(); await p.getByTestId('tour-tab-segment').click(); await p.waitForSelector('[data-testid=tour-groups]')
    ok(await p.locator('[data-testid^=tour-sg-]').count() === 8, `${w} eight target groups`)
    await p.screenshot({ path: `${OUT}/63c-tour-${w}.png` })
    await p.getByTestId('tour-sg-periphery').click(); await p.waitForTimeout(400)
    ok(await p.locator('[data-testid=tour-groups]').count() === 0, `${w} tour done, picker closed`)
    await p.getByTestId('back-month').click(); await p.getByTestId('grp-public').click(); await p.getByTestId('pub-social').click(); await p.getByTestId('social-post').click(); await p.waitForTimeout(300); await p.getByTestId('back-month').click(); await p.waitForTimeout(200)
    await p.locator(NAV).getByText('חדשות', { exact: true }).click(); await p.waitForTimeout(400)
    await p.getByTestId('news-tab-feed').click(); await p.waitForSelector('[data-testid=feed]')
    ok(await p.getByTestId('feed-post').count() === 8, `${w} feed shows 8 posts`)
    await p.screenshot({ path: `${OUT}/63c-feed-${w}.png` })
    await p.getByTestId('feed-tab-mine').click(); await p.waitForTimeout(200)
    ok(await p.getByTestId('feed-post').count() === 1, `${w} "mine" shows my post`)
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
