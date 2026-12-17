const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 } });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.goto('http://localhost:4173');
  await pg.evaluate(() => navigator.serviceWorker.ready);
  await pg.reload();
  await pg.waitForTimeout(800);
  const manifest = await pg.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).ok);
  await ctx.setOffline(true);
  await pg.reload();
  await pg.waitForSelector('#root *', { timeout: 8000 });
  const body = (await pg.locator('body').innerText()).length;
  console.log('manifest ok:', manifest, 'offline render chars:', body, 'errors:', errs.length ? errs : 'none');
  await b.close();
})();
