const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'; const OUT = process.env.OUT || 'test-results'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch()
  for (const w of [360, 393]) {
    const ctx = await b.newContext({ viewport: { width: w, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
    await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]'); await p.getByTestId('start-career').click()
    await p.getByTestId('gender-m').click(); const before = await p.getByLabel('שם הדמות שלך').inputValue(); await p.getByTestId('random-name').click()
    const nm = await p.getByLabel('שם הדמות שלך').inputValue(); ok(nm.length > 3 && nm !== before, `${w} random name ${nm}`)
    const opts = await p.getByLabel('רקע',{exact:true}).locator('option').allInnerTexts(); ok(opts.length === 6 && opts.some(t => t === 'אלוף במילואים') && opts.some(t => t === 'כלכלן') && opts.some(t => t === 'יזם הייטק'), `${w} 6 gendered (m) backgrounds: ${opts.join(',')}`)
    await p.getByTestId('gender-f').click(); const o2 = await p.getByLabel('רקע',{exact:true}).locator('option').allInnerTexts(); ok(o2.includes('אלופה במילואים') && o2.includes('כלכלנית') && o2.includes('פעילה חברתית'), `${w} gendered (f)`)
    await p.screenshot({ path: `${OUT}/67-setup-${w}.png` })
    await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('economist'); await p.getByTestId('confirm-career').click()
    await p.waitForSelector('[data-testid=ceremony]'); await p.getByTestId('ceremony-skip').click(); if (await p.getByTestId('ceremony').count()) await p.getByTestId('ceremony-skip').click()
    await p.waitForSelector('[data-testid=spotlight]'); await p.waitForTimeout(600); ok(true, `${w} spotlight shown`); await p.screenshot({ path: `${OUT}/67-spot1-${w}.png` })
    for (let i = 0; i < 3; i++) await p.getByTestId('spot-next').click()
    await p.waitForTimeout(400); await p.screenshot({ path: `${OUT}/67-spot4-${w}.png` }); await p.getByTestId('spot-next').click(); ok(await p.getByTestId('spotlight').count() === 0, `${w} spotlight finished`)
    ok(await p.getByTestId('brewing').isVisible(), `${w} brewing card`)
    // party: camp + chat
    await p.getByTestId('grp-party').click(); await p.waitForSelector('[data-testid=camp-card]'); ok(await p.getByTestId('faction-chat').isVisible(), `${w} faction chat`)
    const pw0 = parseInt(await p.getByTestId('camp-power').innerText()); await p.getByTestId('camp-rally').click().catch(() => {}); await p.waitForTimeout(1500)
    const pw1 = parseInt(await p.getByTestId('camp-power').innerText()); ok(pw1 > pw0, `${w} rally raised camp power ${pw0}->${pw1}`); await p.screenshot({ path: `${OUT}/67-party-${w}.png`, fullPage: true })
    await p.getByTestId('back-month').click()
    // CRM
    await p.getByTestId('grp-outside').click(); await p.waitForSelector('[data-testid=crm]'); ok(/3\/3/.test(await p.getByTestId('calls-left').innerText()), `${w} 3/3 calls`)
    await p.getByTestId('crm-call').first().click(); ok(/2\/3/.test(await p.getByTestId('calls-left').innerText()), `${w} calls 2/3`)
    await p.getByTestId('crm-cat-journalist').click(); ok(await p.getByTestId('crm-card').count() === 3, `${w} filter journalists`); await p.screenshot({ path: `${OUT}/67-crm-${w}.png` })
    await p.getByTestId('back-month').click()
    // promises
    await p.getByTestId('grp-ach').click(); await p.waitForTimeout(500); ok(await p.getByTestId('pledges-two').isVisible(), `${w} two-sided pledges`)
    await p.getByTestId('back-month').click()
    // news
    await p.locator('nav[aria-label="ניווט מהיר"]').getByText('חדשות', { exact: true }).click(); await p.waitForSelector('[data-testid=newspaper]')
    ok(/גיליון 1/.test(await p.getByTestId('issue').innerText()) && await p.getByTestId('weather').isVisible() && await p.getByTestId('poll-card').count() === 1, `${w} newspaper masthead + weather + poll`); await p.screenshot({ path: `${OUT}/67-news-${w}.png` })
    // map
    await p.locator('nav[aria-label="ניווט מהיר"]').getByText('מפה', { exact: true }).click(); await p.waitForSelector('[data-testid=map-page]')
    ok(await p.locator('[data-testid^=region-]').filter({ hasNot: p.locator('ul') }).count() >= 7, `${w} 7 regions`)
    await p.getByTestId('layer-mine').click(); await p.getByTestId('region-jerusalem').click(); await p.getByTestId('layer-battle').click(); ok(await p.getByTestId('battle-card').isVisible(), `${w} layers + battle card`)
    await p.screenshot({ path: `${OUT}/67-map-${w}.png`, fullPage: true })
    ok(errs.length === 0, `${w} no console/page errors ${errs.join('|').slice(0, 200)}`); await ctx.close()
  }
  await b.close(); console.log(bad ? `${bad} FAILED` : 'ALL OK'); process.exit(bad ? 1 : 0)
})()
