const { chromium } = require('playwright'); const U = 'http://127.0.0.1:4173/'
let bad = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++ }
;(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 393, height: 851 }, locale: 'he-IL', hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
  let dialogs = 0; p.on('dialog', d => { dialogs++; d.dismiss() })
  await p.goto(U + '#/home'); await p.waitForSelector('[data-testid=start-career]')
  await p.getByTestId('start-career').click(); await p.getByLabel('שם הדמות שלך').fill('נועה'); await p.getByLabel('מפלגה').selectOption({ index: 3 }); await p.getByLabel('רקע',{exact:true}).selectOption('media')
  await p.getByTestId('confirm-career').click(); await p.waitForSelector('[data-testid=hud61]'); await p.waitForTimeout(500)
  ok(/₪\d+(\.\d)?K/.test(await p.getByTestId('hud61').innerText()), 'HUD money uses ₪..K')
  await p.getByTestId('grp-staff').click(); await p.waitForSelector('[data-testid=polls]')
  ok(await p.locator('[data-testid=polls] li').count() >= 3, 'polls card lists parties')
  // native dialogs replaced: government page buttons open a modal, not window.confirm
  await p.goto(U + '#/government'); await p.waitForTimeout(800)
  const clr = p.getByRole('button', { name: /ניקוי כל המינויים|מחיקת הכול/ }).first()
  if (await clr.count() && await clr.isEnabled()) { await clr.click(); await p.waitForTimeout(300); ok(await p.getByRole('dialog').count() > 0, 'clear-government opens a modal'); await p.keyboard.press('Escape') }
  ok(dialogs === 0, 'no native dialogs fired')
  ok(errs.length === 0, 'no page errors ' + errs.join('|'))
  await b.close(); process.exit(bad ? 1 : 0)
})()
