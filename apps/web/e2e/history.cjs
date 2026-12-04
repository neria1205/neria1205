const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 360, height: 740 } });
  const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e)));
  pg.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
  });
  await pg.goto('http://localhost:4173');
  await pg.getByRole('button', { name: /משחק חדש/ }).click();
  await pg.locator('input').first().fill('דנה');
  for (let i = 0; i < 3; i++) await pg.getByRole('button', { name: 'הבא' }).click();
  for (let i = 0; i < 20; i++) await pg.getByRole('button', { name: '+' }).first().click();
  await pg.getByRole('button', { name: 'הבא' }).click();
  await pg.getByRole('button', { name: /התחל/ }).click();
  for (let i = 0; i < 4; i++) {
    await pg.getByRole('button', { name: 'סיים שבוע' }).click();
    await pg
      .getByRole('button', { name: 'המשך' })
      .first()
      .click({ timeout: 800 })
      .catch(() => {});
    const d = pg.locator('[role=dialog] button.block').first();
    if (await d.count()) await d.click();
    await pg
      .getByRole('button', { name: 'המשך' })
      .first()
      .click({ timeout: 300 })
      .catch(() => {});
  }
  const weekOf = async () =>
    (await pg.locator('.card', { hasText: 'דנה' }).first().innerText()).match(/שבוע \d+/)[0];
  const weekBefore = await weekOf();
  await pg.getByRole('button', { name: 'עוד' }).click();
  await pg.getByRole('tab', { name: 'הגדרות' }).click();
  await pg.getByRole('button', { name: 'חזור לכאן' }).nth(2).click();
  await pg.getByRole('button', { name: 'אשר חזרה' }).click();
  await pg.getByRole('button', { name: 'לוח בקרה' }).click();
  const txt = await weekOf();
  console.log(
    'before:',
    weekBefore,
    '| after rewind card:',
    txt.replace(/\n/g, ' ').slice(0, 60),
    'errors:',
    errs.length ? errs : 'none',
  );
  await b.close();
})();
