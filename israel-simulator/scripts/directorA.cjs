const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
    await p.goto(U + '#/overview'); await p.waitForTimeout(800)
    // get into simulation (38th government quick start) if the game is still in setup
    const quick = p.getByRole('button', { name: 'התחל עם הממשלה ה-38' }); if (await quick.count()) { await quick.click(); await p.waitForTimeout(600) }
    await p.goto(U + '#/director'); await p.waitForTimeout(900)
    ok(await p.getByText('חודש 1', { exact: false }).first().isVisible(), `${w} month 1 page`)
    ok(/פעולות:\s*5\/5/.test(await p.locator('body').innerText()), `${w} 5 actions`)
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${w} no horizontal overflow`)
    await p.screenshot({ path: `${OUT}/dirA-month1-${w}.png`, fullPage: true })
    ok(await p.getByTestId('event-why').count() === 1, `${w} crisis explains why it happened`)
    ok(await p.getByTestId('objectives').count() === 1 && await p.getByTestId('objective').count() >= 1, `${w} objectives with progress`)
    await p.getByRole('button', { name: /הישגים \(/ }).click(); ok(await p.getByTestId('achievements').locator('li').count() >= 10, `${w} achievements list with conditions`)
    // pick a category and an action
        await p.getByRole('button', { name: 'השפעה על הציבור' }).click({ timeout: 4000 }); await p.locator('button.text-start', { hasText: 'קמפיין לאומי' }).first().click({ timeout: 4000 })
    ok(/סיכוי הצלחה/.test(await p.locator('body').innerText()), `${w} chance shown in modal`)
    await p.screenshot({ path: `${OUT}/dirA-modal-${w}.png` })
    await p.getByRole('button', { name: 'בצע', exact: true }).last().click(); await p.waitForTimeout(500)
    ok(/פעולות:\s*4\/5/.test(await p.locator('body').innerText()), `${w} budget decreased`)
    ok(await p.getByText('בוצע החודש').count() === 1, `${w} done list`)
    // D-B: actors card
    ok(await p.getByText('שחקנים מרכזיים').count() === 1, `${w} actors card`)
    const acts = p.getByTestId('actor'); ok(await acts.count() >= 4, `${w} several actors`)
    await acts.first().locator('summary').click(); ok(/למה:/.test(await acts.first().innerText()) && /יריב/.test(await acts.first().innerText()), `${w} actor agenda explained`)
    ok(/אינו מייצג את האנשים האמיתיים/.test(await p.locator('body').innerText()), `${w} disclaimer on actors`)
    await p.screenshot({ path: `${OUT}/dirB-actors-${w}.png` })
    // end month (confirm dialog)
    await p.getByRole('button', { name: /סיום חודש/ }).click(); await p.getByRole('button', { name: 'סיים חודש' }).click(); await p.waitForTimeout(1500)
    ok(/סיכום חודש 1/.test(await p.locator('body').innerText()), `${w} month report`)
    ok(/חודש 2/.test(await p.locator('body').innerText()), `${w} month 2`)
    ok(/אירוע חדש:|חודש שקט|תוצאה מאוחרת:/.test(await p.locator('body').innerText()), `${w} report says what comes next`)
    ok(/מהלכים של שחקנים/.test(await p.locator('body').innerText()), `${w} actor moves in report`)
    await p.screenshot({ path: `${OUT}/dirA-report-${w}.png`, fullPage: true })
    await p.getByRole('button', { name: /הבנתי/ }).click(); await p.waitForTimeout(300)
    ok(/פעולות:\s*5\/5/.test(await p.locator('body').innerText()), `${w} budget reset`)
    ok(await p.locator('[aria-label="בקרת זמן"]').count() === 0, `${w} weekly controls hidden`)
    ok(errs.length === 0, `${w} no page errors ${errs.join('|')}`)
    await ctx.close()
  }
  await b.close(); process.exit(bad ? 1 : 0)
})()
