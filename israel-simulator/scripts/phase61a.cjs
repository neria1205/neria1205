const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=hemi61]'); await p.waitForTimeout(400)
    ok(/61 \/ 120/.test(await p.locator('[data-testid=hemi61]').innerHTML()), `${w} home shows 61 / 120`)
    ok(await p.getByTestId('disclaimer-top').count() === 1, `${w} disclaimer on home`)
    ok(await p.getByTestId('start-career').isEnabled() && await p.getByTestId('disclaimer-top').count() === 1, `${w} start enabled, disclaimer shown as plain text`); await p.screenshot({ path: `${OUT}/61a-home-${w}.png` })
    await p.getByTestId('start-career').click()
    await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('media')
    await p.screenshot({ path: `${OUT}/61a-wizard-${w}.png` })
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(600)
    ok(/\/ 61/.test(await p.getByTestId('with-you').innerText()), `${w} HUD shows X / 61`)
    ok(/3\/3/.test(await p.getByTestId('actions-left').innerText()), `${w} 3 actions on normal`)
    await p.screenshot({ path: `${OUT}/61a-month-${w}.png` })
    // bottom nav has the career tabs
    for (const t of ['החודש שלי', 'אנשים', 'כנסת', 'חדשות', 'מפה']) ok(await p.locator('nav[aria-label="ניווט מהיר"]').getByText(t, { exact: true }).count() === 1, `${w} tab ${t}`)
    // 61-C: bill wizard, forecast, free vote, public actions
    await p.getByTestId('grp-knesset').click(); await p.getByTestId('task-bills').click(); await p.getByRole('button', { name: 'כתיבת הצעת חוק' }).click(); await p.getByLabel('כותרת ההצעה').fill('הצעת חוק לבדיקת הממשק'); ok(await p.getByTestId('wizard-preview').count() === 1, `${w} wizard preview`)
    await p.screenshot({ path: `${OUT}/61c-wizard-${w}.png` }); await p.getByRole('button', { name: /הגש הצעה/ }).click(); await p.waitForTimeout(400)
    const card = p.getByTestId('bill-card').filter({ hasText: 'הצעת חוק לבדיקת הממשק' }); ok(await card.count() === 1, `${w} my bill card`)
    ok(/תחזית/.test(await card.innerText()), `${w} forecast on bill card`)
    await card.getByRole('button', { name: 'נגד' }).click(); ok(await card.getByRole('button', { name: 'נגד' }).getAttribute('aria-pressed') === 'true', `${w} free vote declared`)
    await p.getByTestId('back-month').click(); await p.getByTestId('grp-public').click(); await p.getByTestId('pub-social').click(); await p.getByTestId('social-post').click(); await p.waitForTimeout(300); await p.getByTestId('back-month').click(); await p.waitForTimeout(200); ok(/פעולות: 1\/3/.test((await p.getByTestId('actions-left').locator('xpath=..').innerText()).replace(/\s/g, '')) || /1\/3/.test(await p.getByTestId('actions-left').innerText()), `${w} actions spent`)
    await p.screenshot({ path: `${OUT}/61c-month-${w}.png`, fullPage: true })
    const before = Number((await p.getByTestId('with-you').innerText()).split('/')[0])
    // play 12 months: use actions, talk to people, end month, close report
    for (let m = 1; m <= 12; m++) {
      await p.locator('nav[aria-label="ניווט מהיר"]').getByText('אנשים', { exact: true }).click()
      const talk = p.getByRole('button', { name: /^פגישה עם/ }); await talk.nth(m % 5).click({ timeout: 3000 }).catch(() => {})
      if (await p.getByRole('radio', { name: /בקשת תמיכה/ }).count()) { await p.getByRole('radio', { name: /הצעת ברית/ }).click(); await p.getByRole('button', { name: /קיים פגישה/ }).click({ timeout: 3000 }).catch(() => {}); if (m === 1) { ok(await p.getByTestId('meeting-result').count() === 1, `${w} meeting result shown`); await p.getByRole('button', { name: 'למה זה קרה?' }).click(); ok(await p.getByTestId('meeting-why').count() === 1, `${w} why panel`); await p.screenshot({ path: `${OUT}/61b-meeting-${w}.png` }) } await p.keyboard.press('Escape'); }
      await p.locator('nav[aria-label="ניווט מהיר"]').getByText('החודש שלי', { exact: true }).click()
      await p.getByRole('button', { name: 'סיום החודש' }).click()
      const conf = p.getByRole('button', { name: 'סיים חודש' }); if (await conf.count()) await conf.click()
      await p.waitForSelector('[data-testid=monthly-report]'); if (m === 1) await p.screenshot({ path: `${OUT}/61a-report-${w}.png` })
      await p.getByRole('button', { name: 'המשך לחודש הבא' }).click()
    }
    ok(/חודש 13/.test(await p.locator('[data-testid=hud61]').innerText()), `${w} 12 months played`)
    await p.locator('nav[aria-label="ניווט מהיר"]').getByText('אנשים', { exact: true }).click(); await p.waitForTimeout(300); await p.screenshot({ path: `${OUT}/61a-people-${w}.png` })
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `${w} no horizontal overflow`)
    const small = await p.evaluate(() => [...document.querySelectorAll('button')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 28) }).length); ok(small === 0, `${w} no tiny buttons (${small})`)
    // Architect still works from the same world
    await p.getByRole('button', { name: /כלי במאי/ }).first().click(); await p.waitForTimeout(500)
    ok(/ארכיטקט/.test(await p.locator('main').innerText()), `${w} architect opens`)
    ok(await p.locator('[data-testid=hud61]').count() === 0, `${w} career HUD hidden in architect`)
    ok(errs.length === 0, `${w} no page errors ${errs.slice(0, 2)}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
