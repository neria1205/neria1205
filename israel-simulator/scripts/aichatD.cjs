const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
const NAV = 'nav[aria-label="ניווט מהיר"]'
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]'); await p.getByLabel('אישור תנאים').check()
    await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע').selectOption('law')
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
    await p.locator(NAV).getByText('אנשים', { exact: true }).click(); await p.waitForTimeout(250)
    await p.getByRole('button', { name: /^שיחה עם/ }).first().click(); await p.waitForSelector('[data-testid=chat-thread]')
    const lines = ['שלום לך', 'מה דעתך על הכלכלה', 'ספר לי על המפלגה', 'יש לי רעיון על תקציב', 'מה נשמע בכנסת']
    for (const l of lines) { await p.getByLabel('הודעה').fill(l); await p.getByRole('button', { name: 'שלח' }).click(); await p.waitForTimeout(350) }
    ok(/שימוש היום/.test(await p.getByTestId('chat-usage').innerText()), `${w} usage line shown`)
    const before = await p.locator('[data-testid=chat-log] [data-role=char]').last().innerText()
    await p.getByTestId('chat-retry').click(); await p.waitForTimeout(500)
    ok(await p.locator('[data-testid=chat-log] [data-role=char]').count() === 5, `${w} retry keeps the number of replies`)
    ok(await p.getByRole('textbox', { name: 'חיפוש בשיחה' }).count() === 1, `${w} in-chat search appears`)
    await p.getByRole('textbox', { name: 'חיפוש בשיחה' }).fill('תקציב'); await p.waitForTimeout(200)
    ok(await p.locator('[data-testid=chat-log] [data-role=player]').count() === 1, `${w} search filters the log`)
    await p.screenshot({ path: `${OUT}/chatD-${w}.png` })
    await p.goto(U + '#/chat'); await p.waitForTimeout(500)
    await p.getByRole('button', { name: 'כל השיחות' }).click().catch(() => {}); await p.waitForTimeout(300)
    await p.getByLabel('חיפוש דמות או שיחה').fill('תקציב'); await p.waitForTimeout(300)
    ok(await p.getByTestId('chat-text-hits').count() === 1, `${w} picker finds text inside conversations`)
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
