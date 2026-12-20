const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    // 1. a backbencher: locked
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]')
    await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('law')
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
    await p.getByTestId('grp-party').click(); await p.waitForSelector('[data-testid=party-hub]')
    ok(await p.getByTestId('list-locked').count() === 1, `${w} a non-leader sees the list locked`)
    await p.screenshot({ path: `${OUT}/63e-locked-${w}.png` })
    await ctx.close()
    // 2. a founder: leader
    const c2 = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const q = await c2.newPage(); const e2 = []; q.on('pageerror', e => e2.push(String(e)))
    await q.goto(U + '#/home'); await q.waitForSelector('[data-testid=start-career]')
    await q.getByTestId('start-career').click(); await q.getByLabel('שם הדמות שלך').fill('נועה'); await q.getByRole('radio').nth(1).click(); await q.getByLabel('רקע',{exact:true}).selectOption('business')
    await q.getByTestId('confirm-career').click(); await q.waitForSelector('[data-testid=hud61]'); await q.waitForTimeout(500)
    await q.getByTestId('grp-party').click(); await q.waitForSelector('[data-testid=party-hub]')
    ok(await q.getByTestId('list-locked').count() === 0 && await q.locator('#list-method').count() === 1, `${w} a founder sees the list tools`)
    await q.screenshot({ path: `${OUT}/63e-leader-${w}.png` })
    await q.getByTestId('method-committee').click(); await q.waitForTimeout(300)
    ok(await q.getByTestId('method-committee').isDisabled(), `${w} method changed (button now current)`)
    ok(await q.locator('[data-testid^=star-st-]').count() === 6, `${w} six stars`)
    ok(!(await q.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    const small = await q.evaluate(() => [...document.querySelectorAll('main button:not([aria-label="סגירה"])')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 40 }).length); const smallL = await q.evaluate(() => [...document.querySelectorAll('main button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 40 }).map(e => e.outerHTML.slice(0, 140))); ok(small === 0, `${w} tap targets (${small}) ${smallL.join('~')}`)
    ok(errs.length + e2.length === 0, `${w} no page errors ${errs.concat(e2).join('|')}`)
    await c2.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
