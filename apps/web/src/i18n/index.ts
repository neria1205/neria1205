import he from './he.json';

type Dict = { [k: string]: string | Dict };

export function t(path: string, vars?: Record<string, string | number>): string {
  let cur: string | Dict | undefined = he as Dict;
  for (const part of path.split('.')) {
    if (cur === undefined || typeof cur === 'string') return path;
    cur = cur[part];
  }
  if (typeof cur !== 'string') return path;
  return vars ? cur.replace(/\{(\w+)\}/g, (_m, k: string) => String(vars[k] ?? '')) : cur;
}

const nf = new Intl.NumberFormat('he-IL');
export const fmt = (n: number): string => nf.format(Math.round(n));
export const fmtSigned = (n: number): string =>
  (n > 0 ? '+' : n < 0 ? '−' : '') + nf.format(Math.abs(Math.round(n * 10) / 10));
export const fmtPct = (x: number, d = 1): string =>
  `${new Intl.NumberFormat('he-IL', { maximumFractionDigits: d, minimumFractionDigits: d }).format(x * 100)}%`;
export default he;
