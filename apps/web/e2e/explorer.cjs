const { chromium } = require('playwright');
const SHOTS = process.env.SHOTS || '/tmp/claude-0/shots';
(async () => {
  for (const [w, h, tag] of [
    [360, 740, 'm'],
    [1280, 800, 'd'],
  ]) {
    const b = await chromium.launch();
    const pg = await b.newPage({ viewport: { width: w, height: h } });
    const errs = [];
    pg.on('pageerror', (e) => errs.push(String(e)));
    pg.on('console', (m) => {
      if (m.type() === 'error') errs.push(m.text());
    });
    await pg.goto('http://localhost:4173');
    await pg.getByRole('button', { name: /סייר תרחיש/ }).click();
    await pg.locator('circle.seat').nth(5).click();
    await pg.screenshot({ path: `${SHOTS}/${tag}-hemi.png`, fullPage: true });
    await pg.getByRole('combobox').first().selectOption({ index: 2 });
    await pg.getByRole('tab', { name: 'מפלגות' }).click();
    await pg.locator('.pcard').nth(1).click();
    await pg.screenshot({ path: `${SHOTS}/${tag}-parties.png`, fullPage: true });
    await pg.getByRole('tab', { name: 'טבלה' }).click();
    const rows = await pg.locator('tbody tr').count();
    const seats = await pg.locator('tfoot td').nth(1).innerText();
    await pg.getByRole('button', { name: 'חזרה' }).click();
    await pg.getByRole('button', { name: /משחק חדש/ }).click();
    await pg.locator('input').first().fill('דנה');
    for (let i = 0; i < 3; i++) await pg.getByRole('button', { name: 'הבא' }).click();
    for (let i = 0; i < 20; i++) await pg.getByRole('button', { name: '+' }).first().click();
    await pg.getByRole('button', { name: 'הבא' }).click();
    await pg.getByRole('button', { name: /התחל/ }).click();
    for (let i = 0; i < 6; i++) {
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
    await pg.screenshot({ path: `${SHOTS}/${tag}-dash.png`, fullPage: true });
    await pg.getByRole('button', { name: 'כנסת ומפלגות' }).click();
    await pg.screenshot({ path: `${SHOTS}/${tag}-gamek.png`, fullPage: true });
    console.log(tag, 'rows', rows, 'seats', seats, 'errors', errs.length ? errs : 'none');
    await b.close();
  }
})();
