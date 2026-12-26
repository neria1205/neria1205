import { useEffect, useMemo, useState } from 'react'
import { Landmark } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Modal } from './ui'
import { EC, capOf, getEl } from '../engine/dirElection'
import { OFFER, emptyOffer, normalizeOffer, offerChance, swornInNow, type FormationOffer } from '../engine/formation61'
import { Hemicycle, reducedMotion } from './Hemicycle'

const pct = (p: number) => `${Math.round(p * 100)}%`
const LEVEL_TONE = ['bg-red-500', 'bg-amber-500', 'bg-lime-500', 'bg-emerald-500']

/** C6: the live 4-level chance meter */
export function ChanceMeter({ p, label, index }: { p: number; label: string; index: number }) {
  return (<div data-testid="chance-meter" role="meter" aria-label="סיכוי לקבלת ההצעה" aria-valuenow={Math.round(p * 100)} aria-valuemin={0} aria-valuemax={100} className="grid gap-1">
    <div className="flex gap-1" dir="rtl" aria-hidden>{OFFER.levels.map((l, i) => <i key={l.label} className={`h-2.5 flex-1 rounded-full ${i <= index ? LEVEL_TONE[index] : 'bg-white/10'}`} />)}</div>
    <div className="text-sm"><b data-testid="chance-level">{label}</b> <span className="text-tx2" dir="ltr">({pct(p)})</span></div>
  </div>)
}

/** Offer builder: join or external support, portfolios, rotation, up to 4 commitments, a speech. */
export function OfferModal({ target, mode, onClose }: { target: string; mode: 'join' | 'external'; onClose: () => void }) {
  const { game: g, apply } = useGame(); const e = getEl(g)!
  const [o, setO] = useState<FormationOffer>({ ...emptyOffer(), mode })
  useEffect(() => setO({ ...emptyOffer(), mode }), [target, mode])
  const party = g.parties.find(p => p.id === target); const n = normalizeOffer(o); const ext = n.mode === 'external'
  const ch = useMemo(() => offerChance(g, target, n), [g, target, o]) // eslint-disable-line react-hooks/exhaustive-deps
  const free = g.government.ministries.filter(m => m.active && !m.ministerId)
  const tog = <T,>(a: T[], x: T, max: number) => (a.includes(x) ? a.filter(y => y !== x) : a.length < max ? [...a, x] : a)
  if (!party) return null
  const canSpeech = capOf(g) >= OFFER.speechCapital
  return (<Modal open onClose={onClose} title={`הצעה ל${party.hebrewName}`}><div className="grid gap-3" data-testid="offer-modal">
    <p className="text-sm"><b>{party.hebrewName}</b> · {party.seats} מנדטים</p>
    <div className="grid grid-cols-2 gap-1.5">{(['join', 'external'] as const).map(m => <Btn key={m} variant={n.mode === m ? 'primary' : 'default'} className="min-h-[44px]" onClick={() => setO({ ...o, mode: m })} data-testid={`offer-${m}`}>{m === 'join' ? 'הצטרפות לקואליציה' : 'תמיכה מבחוץ'}</Btn>)}</div>
    {!ext && <fieldset className="grid gap-1" data-testid="offer-portfolios"><legend className="text-xs font-bold text-tx2">תיקים (עד {OFFER.maxPortfolios}) · משרדים פנויים: {free.length}</legend>
      <div className="flex flex-wrap gap-1.5">{free.slice(0, 14).map(m => <button key={m.id} type="button" aria-pressed={n.portfolios.includes(m.id)} className={`px-2.5 min-h-[40px] rounded-full border text-xs ${n.portfolios.includes(m.id) ? 'bg-cobalt/30 border-cobalt' : 'border-line'}`} onClick={() => setO({ ...o, portfolios: tog(o.portfolios, m.id, OFFER.maxPortfolios) })}>{m.name}</button>)}</div></fieldset>}
    {!ext && <label className="flex gap-2 text-sm items-center min-h-[40px]"><input type="checkbox" checked={n.rotation} onChange={ev => setO({ ...o, rotation: ev.target.checked })} data-testid="offer-rotation" />רוטציה בראשות הממשלה</label>}
    <fieldset className="grid gap-1" data-testid="offer-commitments"><legend className="text-xs font-bold text-tx2">התחייבויות (עד {OFFER.maxCommitments}) · נרשמות כהסכם קואליציוני</legend>
      {OFFER.commitments.map(c => <label key={c.id} className="flex gap-2 text-sm items-center min-h-[40px]"><input type="checkbox" checked={n.commitments.includes(c.id)} disabled={!n.commitments.includes(c.id) && n.commitments.length >= OFFER.maxCommitments} onChange={() => setO({ ...o, commitments: tog(o.commitments, c.id, OFFER.maxCommitments) })} />{c.label}</label>)}</fieldset>
    <label className="flex gap-2 text-sm items-center min-h-[40px]"><input type="checkbox" checked={n.speech} disabled={!canSpeech && !n.speech} onChange={ev => setO({ ...o, speech: ev.target.checked })} data-testid="offer-speech" />נאום פומבי בעד השותפות (עולה {OFFER.speechCapital} {g.director ? 'הון' : 'כסף'})</label>
    <ChanceMeter p={ch.p} label={ch.level.label} index={ch.level.index} />
    <details className="text-xs"><summary className="cursor-pointer text-accent font-bold">למה זה הסיכוי?</summary><ul className="mt-1 space-y-0.5">{ch.factors.map((f, i) => <li key={i} className="flex justify-between gap-2"><span>{f.label}</span><span className={`num font-bold ${f.d >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>{f.d > 0 ? '+' : ''}{Math.round(f.d * 100)}%</span></li>)}</ul></details>
    <div className="flex gap-2 justify-end"><Btn onClick={onClose}>ביטול</Btn><Btn variant="primary" className="min-h-[48px]" disabled={e.actionsLeft <= 0} data-testid="offer-send" onClick={() => { if (apply({ type: 'DIRECTOR_ELECTION', op: 'offer', target, offer: n })) onClose() }}>שליחת ההצעה</Btn></div>
  </div></Modal>)
}

/** "If sworn in now": preview with warnings */
export function SwornPreview() {
  const { game: g } = useGame(); const sw = useMemo(() => swornInNow(g), [g])
  const rows = Object.entries(sw.ministers).map(([id, n]) => ({ p: g.parties.find(x => x.id === id), n })).filter(r => r.p).sort((a, b) => b.n - a.n)
  return (<Card title="אם הממשלה תושבע עכשיו" className="mb-4"><div className="grid gap-1.5 text-sm" data-testid="sworn-preview">
    <div className="flex flex-wrap gap-1.5"><Badge tone={sw.minority ? 'warn' : 'ok'}>{sw.seats} מנדטים</Badge><Badge tone="mute">{sw.vacant} משרדים פנויים</Badge></div>
    <div className="flex flex-wrap gap-1.5 text-xs">{rows.map(r => <span key={r.p!.id} className="px-2 py-0.5 rounded-full border border-line" style={{ borderColor: r.p!.color }}>{r.p!.shortName}: {r.n} תיקים</span>)}</div>
    {sw.warnings.map((w, i) => <div key={i} className="text-xs text-warn border border-warn/40 rounded-lg px-2 py-1" role="note" data-testid="sworn-warning">{w}</div>)}
    {!sw.warnings.length && <div className="text-xs text-emerald-300">אין אזהרות.</div>}
  </div></Card>)
}

export function BroadButton({ disabled }: { disabled: boolean }) {
  const { apply } = useGame()
  return <Btn className="min-h-[44px]" disabled={disabled} data-testid="broad" onClick={() => apply({ type: 'DIRECTOR_ELECTION', op: 'broad' })}>ממשלה רחבה (הצעה לשלוש הגדולות)</Btn>
}

export interface Swear { pm: string; seats: number; colors: string[] }
/** Skippable swearing-in sequence. Fired with window event 'swear-in'. */
export function SwearingIn() {
  const [sw, setSw] = useState<Swear | null>(null); const [lit, setLit] = useState(0)
  useEffect(() => { const h = (ev: Event) => { const d = (ev as CustomEvent<Swear>).detail; setSw(d); setLit(reducedMotion() ? 120 : 0) }; window.addEventListener('swear-in', h); return () => window.removeEventListener('swear-in', h) }, [])
  useEffect(() => { if (!sw || lit >= sw.colors.length) return; const t = setInterval(() => setLit(v => Math.min(sw.colors.length, v + 3)), 30); return () => clearInterval(t) }, [sw, lit])
  if (!sw) return null
  const colors = sw.colors.map((c, i) => (i < lit ? c : '#1e293b'))
  return (<div className="fixed inset-0 z-[80] bg-bg/95 backdrop-blur grid place-items-center p-4 fade-in" role="dialog" aria-modal="true" aria-label="השבעת הממשלה" data-testid="swearing-in">
    <div className="card p-5 w-full max-w-md grid gap-3 text-center">
      <div aria-hidden className="w-14 h-14 mx-auto rounded-2xl grid place-items-center bg-sky-500/10 border border-sky-500/40 text-sky-300"><Landmark size={30} strokeWidth={1.75} /></div><h2 className="font-extrabold text-xl">הממשלה הושבעה</h2>
      <p className="text-sm text-tx2">בראשות {sw.pm} · {sw.seats} מנדטים בקואליציה</p>
      <Hemicycle colors={colors} label="מושבי הקואליציה" />
      <Btn variant="primary" className="min-h-[48px]" onClick={() => setSw(null)} data-testid="swear-skip">{lit >= sw.colors.length ? 'להמשך' : 'דילוג'}</Btn>
    </div></div>)
}
export const roundsLine = (round: number, max: number) => `סבב ${Math.min(round, max)} מתוך ${max} · ${EC.formation.daysPerRound} ימים בסבב`
