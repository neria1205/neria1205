const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 360, height: 740 } });
  const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e)));
  pg.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await pg.goto('http://localhost:4173');
  await pg.getByRole('button', { name: /משחק חדש|התחל/ }).first().click();
  await pg.locator('input').first().fill('בדיקה');
  await pg.getByRole('button', { name: /הבא/ }).click();
  await pg.locator('.choice', { hasText: 'ראש סניף' }).click();
  const sel = await pg.locator('select').count();
  await pg.getByRole('button', { name: /הבא/ }).click();
  console.log('party select:', sel, 'errors:', errs.length ? errs : 'none');
  await b.close();
})();
