// Inlines the embedded build into a single HTML file: dist-artifact/english-command.html
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist-artifact');
const assets = readdirSync(join(dir, 'assets'));
const js = assets.filter((f) => f.endsWith('.js'));
const css = assets.filter((f) => f.endsWith('.css'));
if (js.length !== 1) throw new Error(`expected one JS bundle, found ${js.length}`);
const script = readFileSync(join(dir, 'assets', js[0]), 'utf8').replace(/<\/script/gi, '<\\/script');
const style = css.map((f) => readFileSync(join(dir, 'assets', f), 'utf8')).join('\n');
const page = `<title>ENGLISH COMMAND</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>html{direction:rtl}body{background:#0b0b0c;color:#f4f4f5;margin:0}
${style}</style>
<div id="root" lang="he" dir="rtl"></div>
<script type="module">
document.documentElement.lang = 'he';
document.documentElement.dir = 'rtl';
${script}
</script>
`;
writeFileSync(join(dir, 'english-command.html'), page);
console.log(`wrote dist-artifact/english-command.html (${(page.length / 1024).toFixed(0)} KB)`);
