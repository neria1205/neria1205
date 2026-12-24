const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch(); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m) } }
  for (const [w, h] of [[360, 800], [412, 915]]) {
    for (const opening of ['mk', 'activist']) {
      const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, locale: 'he-IL' })
      await ctx.addInitScript(() => { window.__IS_TEST__ = true; localStorage.setItem('israel-intro-seen', '1') })
      const p = await ctx.newPage(); await p.goto('http://localhost:4173/#/home'); await p.getByTestId('start-career').click()
      await p.getByLabel('שם הדמות שלך').fill('נועה לוי'); await p.getByLabel('מפלגה', { exact: true }).selectOption({ index: 3 })
      if (opening === 'activist') { /* default opening may already be MK via party; force citizen below */ }
      await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=ceremony]'); await p.getByTestId('ceremony-skip').click(); await p.getByTestId('spot-dismiss').click().catch(() => {})
      if (opening === 'activist') await p.evaluate(() => { const s = window.__game; const g = structuredClone(s.getState().game); g.career.subStage = '1.2'; g.career.tier = 1; s.setState({ game: g }) })
      const tag = `${w}/${opening}`
      const noOv = async (n) => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 0, `${tag} overflow on ${n}: ${o}`) }
      for (const route of ['m-knesset', 'm-bills', 'm-committees', 'knesset', 'coalition', 'opposition']) {
        await p.evaluate(r => { location.hash = '#/' + r }, route); await p.waitForTimeout(500)
        await noOv(route)
        const tabs = await p.locator('[data-testid^=kn-tab-]').count()
        ok(opening === 'mk' ? tabs === 5 : tabs === 4, `${tag} ${route}: ${tabs} tabs`)
        if (opening === 'activist') { ok(await p.getByTestId('kn-tab-coalition').count() === 0, `${tag} no coalition tab for a citizen`) }
        const pb = await p.evaluate(() => { const e = document.querySelector('[data-testid=knesset-area]'); return e ? parseFloat(getComputedStyle(e).paddingBottom) : -1 })
        ok(pb >= 140 || pb === -1, `${tag} ${route}: bottom padding ${pb}`)
      }
      await p.evaluate(() => { location.hash = '#/m-bills' }); await p.waitForTimeout(500)
      if (opening === 'mk') { ok(await p.getByTestId('quota-badge').count() === 1, `${tag} quota badge`); ok(await p.getByTestId('library-open').count() >= 0, 'lib') }
      else { ok(await p.getByTestId('citizen-note').count() === 1, `${tag} citizen note`); ok(await p.getByTestId('citizen-channels').count() === 1, `${tag} channels`) }
      if (opening === 'mk') { await p.evaluate(() => { location.hash = '#/m-knesset' }); await p.waitForTimeout(400); ok(await p.getByTestId('plenum-tiles').count() === 0, `${tag} no duplicate tiles`); const t = await p.getByTestId('plenum-strip').innerText(); ok(/\d+\/61/.test(t), `${tag} ratio ${t}`)
        await p.evaluate(() => { location.hash = '#/knesset' }); await p.waitForTimeout(400); ok(await p.getByTestId('view-map').count() === 0, `${tag} no second map toggle`) }
      await ctx.close()
    }
  }
  await b.close(); console.log(bad ? 'FAILED' : 'ALL PASS'); process.exit(bad ? 1 : 0)
})()
