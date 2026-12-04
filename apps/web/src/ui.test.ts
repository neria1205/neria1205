import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { t } from './i18n';

const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) =>
    statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)],
  );
const files = walk(new URL('.', import.meta.url).pathname).filter(
  (f) => f.endsWith('.tsx') || (f.endsWith('.ts') && !f.endsWith('.test.ts')),
);

describe('UI rules', () => {
  it('has no Hebrew literals in source (strings live in he.json)', () => {
    for (const f of files) expect(/[֐-׿]/.test(readFileSync(f, 'utf8')), f).toBe(false);
  });
  it('every literal t() key exists in he.json', () => {
    const missing: string[] = [];
    for (const f of files)
      for (const m of readFileSync(f, 'utf8').matchAll(/\bt\('([a-zA-Z0-9_.]+)'/g))
        if (t(m[1]!) === m[1]) missing.push(`${f}:${m[1]}`);
    expect(missing).toEqual([]);
  });
  it('no <button> without an onClick handler', () => {
    for (const f of files.filter((x) => x.endsWith('.tsx'))) {
      const src = readFileSync(f, 'utf8');
      for (let i = src.indexOf('<button'); i >= 0; i = src.indexOf('<button', i + 1)) {
        const head = src.slice(i, src.indexOf('</button>', i));
        expect(
          /onClick=/.test(head.slice(0, head.indexOf('>{') > 0 ? head.indexOf('>{') : 600)) ||
            /onClick=/.test(head),
          `${f}: ${head.slice(0, 60)}`,
        ).toBe(true);
      }
    }
  });
});
