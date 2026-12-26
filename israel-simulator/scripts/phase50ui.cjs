const { chromium } = require('playwright')
;(async () => {
  const b = await chromium.launch(); let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m) } }
  for (const [w, h] of [[360, 800], [412, 915]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: w === 412 ? 2 : 1, hasTouch: true, isMobile: true, locale: 'he-IL' })
    await ctx.addInitScript(() => { window.__IS_TEST__ = true; localStorage.setItem('israel-intro-seen', '1') })
    const p = await ctx.newPage(); await p.goto('http://localhost:4173/#/home'); await p.getByTestId('start-career').click()
    await p.getByLabel('שם הדמות שלך').fill('נועה לוי'); await p.getByLabel('מפלגה', { exact: true }).selectOption({ index: 3 })
    await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=ceremony]'); await p.getByTestId('ceremony-skip').click(); await p.getByTestId('spot-dismiss').click().catch(() => {})
    const mut = fn => p.evaluate(`(() => { const s = window.__game; const g = structuredClone(s.getState().game); (${fn})(g); s.setState({ game: g }) })()`)
    const shot = n => p.screenshot({ path: `/tmp/p50-${w}-${n}.png`, fullPage: false })
    const noOv = async n => { const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(o <= 0, `${w} overflow ${n}: ${o}`) }
    const open = async () => { await p.evaluate(() => { location.hash = '#/m-party' }); await p.waitForTimeout(500) }
    const noSlash = async n => { const t = await p.locator('body').innerText(); ok(!/[א-ת]\/(ת|ה|ית|תה)(?![א-ת])/.test(t), `${w} slash-gendered text on ${n}`) }
    // MK default
    await open(); ok(await p.getByTestId('party-hub').count() === 1, `${w} hub`); ok((await p.getByTestId('ptab-camp').getAttribute('aria-selected')) === 'true', `${w} MK defaults to camp`)
    ok(await p.getByTestId('ptab-org').count() === 0, `${w} MK has no org tab`); ok(await p.getByTestId('to-bureau').count() === 0, `${w} MK no bureau link`); ok(await p.getByTestId('rank-actions').count() === 1, `${w} rank actions`)
    await noOv('mk'); await noSlash('mk'); await shot('mk')
    // no party
    await mut(g => { g.career.partyId = null }); await open(); ok(await p.getByTestId('party-gate').count() === 1, `${w} gate`); await noOv('gate'); await shot('gate')
    await p.evaluate(() => { location.hash = '#/m-month' }); await p.waitForTimeout(400); ok(await p.getByTestId('grp-party').count() === 0, `${w} party tile hidden`)
    // non-MK member
    await mut(g => { g.career.partyId = g.parties.find(x => x.seats > 4 && x.kind !== 'faction').id; g.career.subStage = '1.2'; const p = g.parties.find(x => x.id === g.career.partyId); if (p.leaderId === g.career.personId) p.leaderId = null })
    await open(); ok(await p.getByTestId('slot-card').count() === 1, `${w} slot card`); ok(await p.getByTestId('slot-badge').count() === 1, `${w} badge`); ok(!(await p.getByTestId('party-header').innerText()).includes('ח״כ בסיעה'), `${w} non-MK label`)
    ok(await p.getByTestId('ptab-org').count() === 0, `${w} member no org`); await noOv('member'); await noSlash('member'); await shot('member')
    // leader seats 0
    await mut(g => { const p = g.parties.find(x => x.id === g.career.partyId); p.leaderId = g.career.personId; p.seats = 0; p.popularity = 4; g.career.subStage = '2.1' })
    await open(); ok((await p.getByTestId('ptab-org').getAttribute('aria-selected')) === 'true', `${w} leader defaults to org`); ok(await p.getByTestId('to-bureau').count() === 1, `${w} bureau open`)
    await p.getByTestId('ptab-camp').click(); await p.waitForTimeout(300); ok(await p.getByTestId('method-primaries').count() === 1, `${w} primaries method`); ok(await p.getByTestId('discipline-locked').count() === 1, `${w} discipline locked`); ok(await p.getByTestId('list-merge').count() === 0, `${w} no duplicate merge card`)
    await noOv('leader'); await noSlash('leader'); await shot('leader')
    await p.getByTestId('to-split-merge').click(); await p.waitForTimeout(400); ok(await p.getByTestId('split-no-seats').count() === 1, `${w} split locked at 0 seats`); await noOv('split'); await shot('split')
    await ctx.close()
  }
  await b.close(); console.log(bad ? `FAILED ${bad}` : 'ALL PASS'); process.exit(bad ? 1 : 0)
})()
