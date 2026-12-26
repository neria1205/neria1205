const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch(); let bad = 0
  const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
  for (const w of [360, 393, 1360]) {
    const p = await b.newPage({ viewport: { width: w, height: 851 } }); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto('http://localhost:4173/#/overview'); await p.waitForTimeout(1200)
    await p.getByRole('button', { name: 'מצב ארכיטקט' }).click(); await p.waitForTimeout(500)
    ok(await p.locator('.architect-mode').count() === 1, `[${w}] architect theme active`)
    ok(await p.locator('.architect-banner').count() === 1, `[${w}] banner shown`)
    // direct control: national indicator
    await p.getByRole('button', { name: 'מצב העולם' }).click()
    await p.getByLabel('פעולה', { exact: true }).selectOption('setIndicator')
    await p.getByLabel('מדד', { exact: true }).selectOption('publicTrust'); await p.getByLabel('ערך 0–100').fill('12')
    await p.getByRole('button', { name: 'בצע', exact: true }).click(); await p.waitForTimeout(400)
    ok(/1 פעולות/.test(await p.locator('main').innerText()), `[${w}] op counted`)
    ok(await p.getByRole('button', { name: /בטל \(1\)/ }).isEnabled(), `[${w}] undo available`)
    await p.getByRole('button', { name: /בטל \(1\)/ }).click(); await p.waitForTimeout(300)
    ok(await p.getByRole('button', { name: /חזור \(1\)/ }).isEnabled(), `[${w}] redo available after undo`)
    // injection
    await p.getByRole('tab', { name: 'הזרקה' }).or(p.getByRole('button', { name: 'הזרקה' })).first().click()
    await p.getByLabel('סוג', { exact: true }).selectOption('protest'); await p.getByLabel('עוצמה', { exact: true }).selectOption('2'); await p.getByLabel('משך (חודשים)', { exact: true }).fill('4')
    await p.getByRole('button', { name: 'בצע', exact: true }).click(); await p.waitForTimeout(400)
    ok(/עקיפות/.test(await p.locator('main').innerText()), `[${w}] injected event`)
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), `[${w}] no overflow`)
    await p.getByRole('button', { name: 'צא והמשך סימולציה' }).click(); await p.waitForTimeout(400)
    ok(await p.locator('.architect-mode').count() === 0, `[${w}] theme gone after exit`)
    ok(errs.length === 0, `[${w}] no errors ${errs.join('|')}`)
    await p.close()
  }
  await b.close(); console.log(bad ? 'FAILED' : 'ALL PASSED'); process.exit(bad ? 1 : 0)
})()
