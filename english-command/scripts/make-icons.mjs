// Renders the app icons (PNG) from inline SVG using the preinstalled Chromium.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public', 'icons');
mkdirSync(out, { recursive: true });

const icon = (size, maskable) => {
  const pad = maskable ? size * 0.18 : 0;
  const radius = maskable ? 0 : size * 0.2;
  const inner = size - pad * 2;
  return `<!doctype html><html><body style="margin:0;background:transparent">
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#18181b"/><stop offset="1" stop-color="#0b0b0d"/></linearGradient></defs>
  <rect width="${size}" height="${size}" rx="${radius}" fill="url(#g)"/>
  <g transform="translate(${pad} ${pad}) scale(${inner / 64})">
    ${maskable ? '' : '<rect x="3" y="3" width="58" height="58" rx="11" fill="none" stroke="#c9a45c" stroke-width="1.4" opacity=".5"/>'}
    <path d="M20 15h24v6H27v8h15v6H27v8h17v6H20z" fill="#c9a45c"/>
  </g>
</svg></body></html>`;
};

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, maskable] of [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, true],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(icon(size, maskable));
  await page.locator('svg').screenshot({ path: join(out, name), omitBackground: !maskable });
  console.log('wrote', name);
}
await browser.close();
