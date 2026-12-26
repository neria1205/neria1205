const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]')
    await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('law')
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
    await p.getByTestId('grp-knesset').click(); await p.waitForTimeout(500); for (const t of ['task-bills','grp-lobby','knesset-coalition','knesset-opposition','knesset-page']) ok(await p.getByTestId(t).count() === 1, `${w} knesset view has ${t}`); await p.getByTestId('grp-lobby').click(); await p.waitForSelector('[data-testid=lobby-list]')
    ok(await p.locator('[data-testid^=lob-l-]').count() >= 6, `${w} lobbies listed`)
    await p.screenshot({ path: `${OUT}/63b-lobby-${w}.png` })
    const first = p.locator('[data-testid^=lob-l-]').first()
    await first.getByRole('button', { name: /הצטרפות/ }).click(); await p.waitForTimeout(300)
    ok(await first.getByRole('button', { name: /גיוס/ }).count() === 1, `${w} joined: recruit shown`)
    const sel = first.locator('select'); await sel.selectOption({ index: 1 }); await first.getByRole('button', { name: /גיוס/ }).click(); await p.waitForTimeout(300)
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    const small = await p.evaluate(() => [...document.querySelectorAll('main button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 40 }).length); ok(small === 0, `${w} tap targets (${small})`)
    await p.getByTestId('back-month').click(); await p.waitForSelector('[data-testid=month-tasks]')
    ok(/[12]\/3/.test((await p.getByTestId('actions-left').innerText()).replace(/\s/g, '')), `${w} back on the hub`)
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
