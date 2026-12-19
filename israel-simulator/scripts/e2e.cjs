// End-to-end smoke test (Playwright). Usage: npm run build && npx vite preview --port 4173 & node scripts/e2e.cjs
const { chromium } = require('playwright')
const SHOTS = process.env.SHOTS || '/tmp/e2e-shots'
require('fs').mkdirSync(SHOTS, { recursive: true })
const URL = process.env.URL || 'http://127.0.0.1:4173/'
let fails = 0
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 }, locale: 'he-IL' })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error' && !/fonts|ERR_|Failed to load resource/.test(m.text())) errors.push(m.text()) })
  await page.addInitScript(() => localStorage.setItem('israel-start', 'blank'))
  await page.goto(URL + '#/overview'); await page.waitForSelector('text=מרכז הפיקוד')
  ok(await page.evaluate(() => document.documentElement.dir) === 'rtl', 'RTL document')
  await page.screenshot({ path: `${SHOTS}/01-overview-election.png` })
  // Elections
  await page.click('aside >> text=בחירות'); await page.waitForSelector('text=עורך תוצאות הבחירות')
  ok(await page.locator('text=120 / 120').first().isVisible(), 'seat counter 120/120')
  const likud = page.getByLabel('מנדטים הליכוד')
  await likud.fill('30'); ok(await page.locator('text=123 / 120').first().isVisible(), 'invalid total 123/120 shown')
  ok(await page.getByRole('button', { name: 'אישור תוצאות הבחירות' }).isDisabled(), 'confirm disabled when invalid')
  await likud.fill('27'); ok(await page.locator('text=120 / 120').first().isVisible(), 'back to 120')
  await page.screenshot({ path: `${SHOTS}/02-election-editor.png` })
  await page.getByRole('button', { name: 'אישור תוצאות הבחירות' }).click()
  await page.waitForSelector('text=ראש הממשלה', { timeout: 5000 })
  // Coalition
  await page.selectOption('select[aria-label="ראש הממשלה"]', { label: 'בנימין נתניהו – הליכוד' })
  for (const [label, role] of [['הליכוד', 'co'], ['ש"ס', 'co'], ['יהדות התורה', 'co'], ['עוצמה יהודית', 'co'], ['הציונות הדתית – זהות', 'co']]) {
    await page.selectOption(`select[aria-label="מעמד ${label}"]`, role).catch(async () => { await page.selectOption(`select[aria-label^="מעמד"] >> nth=0`, role) })
  }
  ok(await page.locator('text=ממשלת מיעוט').count() > 0 || await page.locator('text=מיעוט').count() > 0, 'minority flagged (53 seats)')
  ok(await page.getByRole('button', { name: 'אישור והקמת הממשלה' }).isDisabled(), 'cannot form minority without explicit acceptance')
  await page.selectOption('select[aria-label="מעמד ישראל ביתנו"]', 'co'); await page.selectOption('select[aria-label="מעמד ביחד"]', 'co')
  await page.screenshot({ path: `${SHOTS}/03-coalition.png` })
  ok(await page.getByRole('button', { name: 'אישור והקמת הממשלה' }).isEnabled(), 'majority coalition can be confirmed')
  // Government: appoint a minister
  await page.click('aside >> text=ממשלה'); await page.waitForSelector('text=לא מאויש')
  await page.locator('.card:has-text("ביטחון") >> button:has-text("מינוי")').first().click()
  await page.selectOption('[role=dialog] select[aria-label="פוליטיקאי"]', { index: 1 }); await page.click('[role=dialog] >> text=אישור')
  await page.waitForSelector('text=מונה/תה', { timeout: 3000 }).catch(() => {})
  await page.screenshot({ path: `${SHOTS}/04-government.png` })
  await page.getByRole('tab', { name: 'קואליציה' }).or(page.locator('aside >> text=כנסת')).first().click(); await page.getByRole('tab', { name: 'קואליציה' }).click(); await page.getByRole('button', { name: 'אישור והקמת הממשלה' }).click()
  await page.waitForSelector('text=אירוע מרכזי – נדרשת החלטה', { timeout: 5000 })
  ok(await page.locator('[role=radio]').count() === 4, 'exactly four decision options')
  await page.screenshot({ path: `${SHOTS}/05-event.png`, fullPage: true })
  // decide with custom
  await page.locator('[role=radio]').nth(3).click()
  await page.locator('#custom').fill('להוריד מסים ולהשקיע בתשתיות')
  await page.getByRole('button', { name: 'אישור החלטה' }).click()
  await page.waitForSelector('text=תוצאות ההחלטה האחרונה'); ok(true, 'custom decision processed')
  await page.screenshot({ path: `${SHOTS}/06-report.png`, fullPage: true })
  await page.getByRole('button', { name: /המשך לתור הבא/ }).click()
  await page.waitForSelector('text=אירוע מרכזי – נדרשת החלטה')
  ok(await page.locator('text=תור 2').count() > 0, 'turn advanced to 2')
  // autosave + reload persistence
  await page.waitForSelector('text=/נשמר/', { timeout: 5000 })
  await page.reload(); await page.waitForSelector('text=תור 2'); ok(true, 'state restored after reload (IndexedDB)')
  // pages render
  for (const p of ['knesset', 'parties', 'politicians', 'opposition', 'economy', 'security', 'media', 'history', 'commands', 'settings']) {
    await page.goto(URL + '#/' + p); await page.waitForTimeout(350)
    ok((await page.locator('main h1').count()) > 0, `page ${p} renders`)
    if (['knesset', 'economy', 'media', 'commands'].includes(p)) await page.screenshot({ path: `${SHOTS}/p-${p}.png`, fullPage: true })
  }
  // dissolve -> campaign -> election -> formation
  await page.goto(URL + '#/commands'); await page.getByRole('button', { name: 'פזר את הכנסת' }).click(); await page.getByRole('button', { name: 'פזר', exact: true }).click()
  await page.waitForSelector('text=נותרו 12 שבועות'); ok(true, 'campaign opened after dissolving the Knesset')
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'הרץ 4 שבועות' }).click()
  await page.getByRole('button', { name: 'קיימו בחירות' }).click(); await page.waitForSelector('text=עורך תוצאות הבחירות')
  ok(await page.locator('text=120 / 120').first().isVisible(), 'proposed election result totals 120')
  await page.screenshot({ path: `${SHOTS}/07-new-election.png` })
  await page.getByRole('button', { name: 'אישור תוצאות הבחירות' }).click(); await page.waitForSelector('text=הקמת הממשלה', { timeout: 5000 })
  ok(await page.locator('text=הקמת הממשלה').count() > 0, 'back to government formation after election')
  // mobile
  const m = await browser.newContext({ viewport: { width: 390, height: 800 }, locale: 'he-IL' }); const mp = await m.newPage(); await mp.addInitScript(() => localStorage.setItem('israel-start', 'blank'))
  await mp.goto(URL + '#/overview'); await mp.waitForSelector('text=מרכז הפיקוד').catch(() => {}); await mp.waitForTimeout(500)
  ok(await mp.locator('nav[aria-label="ניווט מהיר"]').isVisible(), 'mobile bottom nav visible')
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)
  ok(!overflow, 'no horizontal overflow on mobile (overview)')
  await mp.screenshot({ path: `${SHOTS}/m-overview.png`, fullPage: true })
  for (const p of ['knesset', 'coalition', 'government', 'economy', 'elections']) { await mp.goto(URL + '#/' + p); await mp.waitForTimeout(400); ok(!(await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2)), `mobile no overflow: ${p}`); await mp.screenshot({ path: `${SHOTS}/m-${p}.png`, fullPage: true }) }
  ok(errors.length === 0, 'no runtime errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''))
  await browser.close(); console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
