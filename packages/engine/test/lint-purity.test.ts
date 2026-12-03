import { describe, expect, it } from 'vitest';
import { ESLint } from 'eslint';

const lint = async (code: string) => {
  const eslint = new ESLint({ cwd: process.cwd() });
  const [r] = await eslint.lintText(code, { filePath: 'packages/engine/src/probe.ts' });
  return r?.messages.map((m) => m.ruleId) ?? [];
};

describe('engine purity lint rules', () => {
  it.each([
    ['Math.random()', 'export const x = Math.random();'],
    ['Date.now()', 'export const x = Date.now();'],
    ['new Date()', 'export const x = new Date();'],
    ['fetch', "export const x = fetch('/a');"],
    ['localStorage', "export const x = localStorage.getItem('a');"],
    ['apps import', "import a from '../../../apps/web/src/App';\nexport const x = a;"],
  ])('forbids %s', async (_n, code) => {
    const rules = await lint(code);
    expect(rules.some((r) => r?.startsWith('no-restricted'))).toBe(true);
  });

  it('allows new Date(arg)', async () => {
    expect(await lint("export const x = new Date('2027-01-03');")).toEqual([]);
  });
});
