const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]')
    await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('business')
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
    ok(await p.getByTestId('grp-outside').count() === 1, `${w} "בחוץ" row on the hub`)
    await p.getByTestId('grp-outside').click(); await p.waitForSelector('[data-testid=outside-list]')
    const cards = await p.locator('[data-testid^=out-o-]').count(); ok(cards >= 10, `${w} ${cards} outside bodies`)
    await p.screenshot({ path: `${OUT}/63a-outside-${w}.png` })
    const first = p.locator('[data-testid^=out-o-]').first()
    const ask = first.getByRole('button', { name: 'בקשת תמיכה' }); ok(await ask.isDisabled(), `${w} asking is locked at the start`)
    await first.getByRole('button', { name: 'פגישה' }).click(); await p.waitForTimeout(300)
    ok(await first.getByRole('button', { name: 'נפגשתם החודש' }).isDisabled(), `${w} meeting once per month`)
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    const small = await p.evaluate(() => [...document.querySelectorAll('main button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 40 }).length); ok(small === 0, `${w} tap targets (${small})`)
    await p.getByTestId('back-month').click(); await p.waitForSelector('[data-testid=month-tasks]')
    ok(/2 \/ 3|2\/3/.test((await p.getByTestId('actions-left').innerText()).replace(/\s/g, '')), `${w} the meeting spent one action`)
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
