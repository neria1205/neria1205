const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
const NAV = 'nav[aria-label="ניווט מהיר"]'
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]');
    await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('law')
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(600)
    ok(await p.getByTestId('month-tasks').count() === 1, `${w} monthly tasks section`)
    ok(/0 \/ 3/.test(await p.getByTestId('month-tasks').innerText()), `${w} shows 0 / 3`)
    ok(await p.getByTestId('month-groups').locator('button').count() === 7, `${w} seven topic groups`)
    const bar = await p.getByTestId('end-month-bar').boundingBox(); const nav = await p.locator(NAV).boundingBox()
    ok(bar && nav && bar.y + bar.height <= nav.y + 1 && bar.y > 400, `${w} end-month bar sits right above the nav ${JSON.stringify([bar && bar.y + bar.height, nav && nav.y])}`)
    await p.screenshot({ path: `${OUT}/62a-hub-${w}.png` })
    await p.mouse.wheel(0, 2000); await p.waitForTimeout(300)
    const last = await p.getByTestId('grp-ach').boundingBox(); ok(last && bar && last.y + last.height <= bar.y + 2, `${w} the last row is not hidden behind the bar`)
    await p.screenshot({ path: `${OUT}/62a-hub-bottom-${w}.png` })
    await p.getByTestId('grp-public').click(); await p.getByTestId('pub-social').click(); await p.getByTestId('social-post').click(); await p.waitForTimeout(300); await p.getByTestId('back-month').click(); await p.waitForTimeout(200)
    ok(/2\/3/.test((await p.getByTestId('actions-left').innerText()).replace(/\s/g, '')), `${w} the post task spends one action`)
    for (const [id, txt] of [['grp-public', 'אנשים ותקשורת'], ['grp-staff', 'צוות וסקרים'], ['grp-moves', 'מהלכים גדולים'], ['grp-ach', 'הישגים והבטחות'], ['grp-knesset', 'חוק או הצבעה']]) {
      await p.getByTestId(id).click(); await p.waitForTimeout(350)
      ok(new RegExp(txt).test(await p.locator('main').innerText()), `${w} opens ${txt}`)
      await p.getByTestId('back-month').click(); await p.waitForTimeout(200)
    }
    await p.getByTestId('grp-staff').click(); await p.waitForTimeout(300); ok(await p.getByTestId('polls').locator('li').count() >= 3, `${w} polls listed`); await p.getByTestId('back-month').click()
    await p.locator(NAV).getByText('מפה', { exact: true }).click(); await p.waitForSelector('[data-testid=map-page]')
    ok(await p.locator('svg polygon').count() === 6, `${w} map has 6 areas`)
    await p.locator('svg g').nth(2).click(); await p.waitForTimeout(200)
    ok(await p.getByTestId('region-shares').locator('li').count() >= 3, `${w} area breakdown shown`)
    await p.screenshot({ path: `${OUT}/62a-map-${w}.png` })
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    const small = await p.evaluate(() => [...document.querySelectorAll('button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 28 }).length); ok(small === 0, `${w} no tiny buttons (${small})`)
    await p.locator(NAV).getByText('החודש שלי', { exact: true }).click(); await p.getByRole('button', { name: 'סיום החודש' }).click(); const c = p.getByRole('button', { name: 'סיים חודש' }); if (await c.count()) await c.click()
    await p.waitForSelector('[data-testid=monthly-report]'); ok(true, `${w} end of month works from the bar`)
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
