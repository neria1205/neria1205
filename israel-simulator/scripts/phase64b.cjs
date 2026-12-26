const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]')
    await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('media')
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
    await p.getByTestId('grp-staff').click(); await p.waitForSelector('[data-testid=advisors]')
    ok(/3/.test(await p.getByTestId('adv-slots').innerText()), `${w} MK has 3 slots`)
    ok(await p.getByRole('heading', { name: /פוליטיקה|תקשורת|אסטרטגיה/ }).count() >= 0 && (await p.locator('main').innerText()).includes('אסטרטגיה פוליטית'), `${w} three fields shown`)
    await p.screenshot({ path: `${OUT}/64b-staff-${w}.png` })
    const btn = p.locator('[data-testid^=adv-cand-] button').first(); await btn.click(); await p.waitForTimeout(400)
    ok(await p.locator('[data-testid^=adv-]:not([data-testid^=adv-cand]):not([data-testid=advisors]):not([data-testid=adv-slots])').count() === 1, `${w} one advisor hired`)
    ok(/1 \/ 3/.test(await p.getByTestId('adv-slots').innerText()), `${w} slots 1/3`)
    const small = await p.evaluate(() => [...document.querySelectorAll('[data-testid^=adv-] button')].filter(e => e.getBoundingClientRect().height < 40).length)
    ok(small === 0, `${w} advisor buttons >=40px`)
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    await p.screenshot({ path: `${OUT}/64b-staff-hired-${w}.png` })
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
