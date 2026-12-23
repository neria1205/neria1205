// npm run size (after a build): lists the biggest chunks, the entry chunk and the initial (modulepreloaded) payload; fails on budget breaches.
const fs = require('fs'), path = require('path'), zlib = require('zlib')
const dir = path.join(__dirname, '..', 'dist'); const assets = path.join(dir, 'assets')
const BUDGET = { entryRawKB: 320, lazyPageRawKB: 900, initialGzipKB: 620 }
const files = fs.readdirSync(assets).filter(f => f.endsWith('.js')).map(f => { const b = fs.readFileSync(path.join(assets, f)); return { f, raw: b.length, gz: zlib.gzipSync(b).length } }).sort((a, b) => b.raw - a.raw)
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8')
const initial = new Set([...html.matchAll(/(?:src|href)="\/?assets\/([^"]+\.js)"/g)].map(m => m[1]))
const kb = n => Math.round(n / 1024)
console.log('Top chunks (raw KB / gzip KB):'); for (const x of files.slice(0, 8)) console.log(`  ${String(kb(x.raw)).padStart(5)} / ${String(kb(x.gz)).padStart(4)}  ${x.f}${initial.has(x.f) ? '  [initial]' : ''}`)
const entry = files.find(x => initial.has(x.f) && /^index-/.test(x.f)); const init = files.filter(x => initial.has(x.f))
const initGz = init.reduce((a, x) => a + x.gz, 0); console.log(`Entry chunk ${kb(entry.raw)}KB raw; initial payload ${init.length} scripts, ${kb(init.reduce((a, x) => a + x.raw, 0))}KB raw / ${kb(initGz)}KB gzip`)
const bad = []; if (kb(entry.raw) > BUDGET.entryRawKB) bad.push('entry chunk over budget'); if (kb(initGz) > BUDGET.initialGzipKB) bad.push('initial gzip over budget')
for (const x of files) if (!initial.has(x.f) && kb(x.raw) > BUDGET.lazyPageRawKB) bad.push(`lazy chunk ${x.f} over ${BUDGET.lazyPageRawKB}KB`)
console.log(bad.length ? 'BUDGET: ' + bad.join('; ') : 'BUDGET OK'); process.exit(bad.length ? 1 : 0)
