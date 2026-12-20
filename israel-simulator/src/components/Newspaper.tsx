import type { GameState } from '../types'
import { CloudLightning, CloudSun, Sun } from 'lucide-react'
import { pollPoint } from '../engine/campaign'

const OUTLETS = ['חדשות 12', 'חדשות 13', 'כאן 11', 'ynet']
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר']
const gauge = (v: number, label: string, tone: string, tid: string) => (
  <div><div className="flex justify-between text-[11px]"><span className="text-tx2">{label}</span><b dir="ltr" data-testid={tid}>{Math.round(v)}</b></div><div className="h-1.5 rounded-full bg-white/10 overflow-hidden" dir="ltr"><div className={`h-full ${tone}`} style={{ width: `${v}%` }} /></div></div>)

/** Print-style editorial masthead + "מזג האוויר הפוליטי" + the latest (simulated) poll attributed to a fictional channel. Display only. */
export function Newspaper({ g }: { g: GameState }) {
  const k = g.career61; const d = new Date(g.currentDate + 'T00:00:00Z'); const issue = (k?.month ?? 0) + 1
  const stab = g.indicators.coalitionStability; const street = Math.max(0, Math.min(100, 0.5 * (100 - g.indicators.socialCohesion) + 0.5 * (100 - g.indicators.publicTrust)))
  const outlet = OUTLETS[(k?.month ?? 0) % OUTLETS.length]
  let top: { name: string; seats: number }[] = []
  try { const seats = pollPoint(g).seats; top = [...g.parties].filter(p => p.kind !== 'faction').map(p => ({ name: p.hebrewName, seats: seats[p.id] ?? 0 })).sort((a, b) => b.seats - a.seats).slice(0, 3) } catch { /* no poll */ }
  const wx = stab >= 60 && street < 45 ? 'sun' : stab < 40 || street >= 60 ? 'storm' : 'part'
  const weather = stab >= 60 && street < 45 ? 'שמשי: קואליציה יציבה ורחוב רגוע' : stab < 40 || street >= 60 ? 'סוער: קואליציה לחוצה או רחוב בוער' : 'מעונן חלקית'
  return (
    <div className="grid gap-2" data-testid="newspaper">
      <header className="card p-3 text-center border-double border-4 border-line">
        <div className="text-[11px] tracking-widest text-tx2">הדף הפוליטי · מהדורה בדיונית</div>
        <h2 className="font-serif font-black text-2xl leading-tight" data-testid="masthead">הדוחות היומי</h2>
        <div className="text-xs text-tx2 border-t border-line mt-1.5 pt-1" data-testid="issue">גיליון {issue} · {MONTHS[d.getUTCMonth()]} {d.getUTCFullYear()}</div>
      </header>
      <section className="card p-3 grid gap-2" aria-label="מזג האוויר הפוליטי" data-testid="weather">
        <h3 className="font-extrabold text-sm">מזג האוויר הפוליטי</h3><div className="text-sm flex items-center gap-1.5" data-wx={wx}>{wx === 'sun' ? <Sun size={16} strokeWidth={1.75} aria-hidden /> : wx === 'storm' ? <CloudLightning size={16} strokeWidth={1.75} aria-hidden /> : <CloudSun size={16} strokeWidth={1.75} aria-hidden />}{weather}</div>
        {gauge(stab, 'יציבות הקואליציה', 'bg-emerald-500', 'w-stab')}{gauge(street, 'מחאת הרחוב (נגזר מלכידות ואמון)', 'bg-red-500', 'w-street')}
      </section>
      {top.length > 0 && <section className="card p-3 grid gap-1" data-testid="poll-card" aria-label="סקר אחרון">
        <div className="text-[11px] text-tx2">סקר אחרון (סימולציה בדיונית) · {outlet}</div>
        <ul className="grid gap-0.5 text-sm">{top.map(t => <li key={t.name} className="flex justify-between"><span>{t.name}</span><b dir="ltr">{t.seats}</b></li>)}</ul></section>}
    </div>)
}
