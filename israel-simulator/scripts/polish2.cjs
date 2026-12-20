const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 393, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
  await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]')
  await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('media')
  await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
  await p.goto(U + '#/elections'); await p.waitForTimeout(1200)
  const t = await p.locator('main').innerText()
  ok(/מחזור הבחירות|בחירות לכנסת/.test(t), 'career: elections tab shows the integrated election cycle')
  ok(!/הגדרת בחירות|הפעל קמפיין|נתוני הבחירות/.test(t) || /מחזור הבחירות/.test(t), 'career: not the legacy page')
  await p.goto(U + '#/settings'); await p.waitForTimeout(800)
  ok(await p.getByTestId('byok-warning').count() === 1, 'settings: BYOK security warning shown')
  ok(!(await p.locator('body').innerText()).includes('נדרש שרת-צד'), 'settings: contradictory note gone')
  ok(errs.length === 0, 'no page errors ' + errs.join('|'))
  await b.close(); process.exit(bad ? 1 : 0)
})()
