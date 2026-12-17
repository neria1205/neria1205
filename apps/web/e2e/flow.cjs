// Run: pnpm --filter @ipg/web build && vite preview --port 4173, then node e2e/flow.cjs
const { chromium } = require('playwright');
const SHOTS = process.env.SHOTS || '/tmp/claude-0/shots';
async function run(width, height, tag) {
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width, height } });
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
  await pg.getByRole('button', { name: 'פעולות' }).click();
  await pg
    .locator('li.action', { hasText: 'התקדמות למפלגה' })
    .first()
    .getByRole('button', { name: 'בצע' })
    .click()
    .catch(() => {});
  await pg.locator('.card.action').first().getByRole('button', { name: 'בצע' }).click();
  await pg.getByRole('button', { name: 'לוח בקרה' }).click();
  for (let i = 0; i < 10; i++) {
    await pg.getByRole('button', { name: 'סיים שבוע' }).click();
    await pg
      .getByRole('button', { name: 'המשך' })
      .first()
      .click()
      .catch(() => {});
    const dec = pg.locator('[role=dialog] button.block').first();
    if (await dec.count()) await dec.click();
    await pg
      .getByRole('button', { name: 'המשך' })
      .first()
      .click({ timeout: 500 })
      .catch(() => {});
  }
  await pg.screenshot({ path: `${SHOTS}/${tag}-week10.png` });
  await pg.getByRole('button', { name: 'עוד' }).click();
  await pg.getByRole('tab', { name: 'הגדרות' }).click();
  await pg.getByRole('button', { name: 'שמור' }).first().click();
  await pg.reload();
  await pg.getByRole('button', { name: 'טען' }).first().click();
  await pg.getByRole('button', { name: 'לוח בקרה' }).waitFor();
  for (let i = 0; i < 40; i++) {
    if (await pg.getByText('סיכום קריירה').count()) break;
    const skip = pg.getByRole('button', { name: /דלג/ });
    if (await skip.isEnabled().catch(() => false)) await skip.click();
    for (let k = 0; k < 4; k++) {
      const dec = pg.locator('[role=dialog] button.block').first();
      if (await dec.count()) {
        await dec.click();
        continue;
      }
      const c = pg.locator('[role=dialog] button.primary').first();
      if (await c.count()) {
        await c.click();
        continue;
      }
      break;
    }
    if (await pg.getByRole('button', { name: /משחק חדש/ }).count()) break;
  }
  await pg.screenshot({ path: `${SHOTS}/${tag}-end.png` });
  console.log(
    tag,
    'errors:',
    errs.length ? errs : 'none',
    'summary:',
    await pg.getByText(/סיכום/).count(),
  );
  await b.close();
}
(async () => {
  await run(360, 740, 'm');
  await run(1280, 800, 'd');
})();
