import type { ReactNode } from 'react'

/** Canonical RTL-safe numbers: the sign and the digits are isolated left-to-right so "+" and "-" never flip inside Hebrew text. */
const sign = (n: number) => (n > 0 ? '+' : n < 0 ? '-' : '')
const one = (n: number) => `${sign(n)}${Math.abs(Math.round(n * 10) / 10)}`
export function Delta({ value, unit, tone = false }: { value: number | [number, number]; unit?: ReactNode; tone?: boolean }) {
  const [a, b] = Array.isArray(value) ? value : [value, value]
  const cls = tone ? (b < 0 ? 'text-red-300' : a > 0 ? 'text-emerald-300' : '') : ''
  return <span className={cls}>{a === b ? <bdi dir="ltr" className="num inline-block">{one(a)}</bdi> : <><bdi dir="ltr" className="num inline-block">{one(a)}</bdi> עד <bdi dir="ltr" className="num inline-block">{one(b)}</bdi></>}{unit ? <> {unit}</> : null}</span>
}
/** "10 ומעלה" instead of a flipped ">=" symbol */
export function MinReq({ value, max }: { value: number; max?: boolean }) {
  return <span><bdi dir="ltr" className="num inline-block">{value}</bdi> {max ? 'ומטה' : 'ומעלה'}</span>
}
