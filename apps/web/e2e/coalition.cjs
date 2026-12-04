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
    await pg.getByRole('button', { name: 'הקמת ממשלה' }).click();
    await pg.locator('.pcard', { hasText: 'ישר!' }).click();
    for (const name of ['ביחד', 'הדמוקרטים', 'ישראל ביתנו']) {
      const card = pg.locator('li.card', { hasText: name }).first();
      await card.getByRole('button', { name: 'הצע קואליציה' }).click();
    }
    for (const name of ['רע"ם', 'המשותפת']) {
      const card = pg.locator('li.card', { hasText: name }).first();
      await card.getByRole('button', { name: 'הצע תמיכה מבחוץ' }).click();
    }
    await pg.screenshot({ path: `${SHOTS}/${tag}-coal.png`, fullPage: true });
    await pg.getByRole('button', { name: 'הצג ממשלה לכנסת' }).click();
    const err = await pg.locator('[role=alert]').count();
    await pg.screenshot({ path: `${SHOTS}/${tag}-coal-end.png`, fullPage: true });
    console.log(tag, 'finalize alert:', err, 'errors:', errs.length ? errs : 'none');
    await b.close();
  }
})();
