import { useMemo, useState } from 'react'
import { AlertTriangle, Compass, Info, Lock, Map as MapIcon, MapPin, Target } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Modal, SevBadge } from '../components/ui'
import { battleOf, newsPins, regionalPoll } from '../engine/regions'
import { regionSupport } from '../engine/social'
import { outletNameFor } from '../engine/media'
import { SEA, SEA_LABELS, SHAPES } from '../data/mapShapes'
import { go } from '../utils/useRoute'
import { tourPick } from '../store/tourPick'
import type { Severity } from '../types'

/** Our own schematic map of 7 regions (stylised, not cartography). Layers: who leads / my strength / battlegrounds. */
type Layer = 'lead' | 'mine' | 'battle'
const LAYERS: [Layer, string][] = [['lead', 'מי מוביל'], ['mine', 'החוזק שלי'], ['battle', 'מוקדי קרב']]
const UI: Record<string, string> = { north: 'צפון', haifa: 'חיפה', center: 'מרכז הארץ', telaviv: 'גוש דן', judea: 'יו"ש', jerusalem: 'ירושלים', south: 'הדרום' }
const PARTY_COL: Record<string, string> = { 'הליכוד': '#2563eb', 'ישר!': '#06b6d4', 'הרשימה המשותפת': '#10b981', 'ש"ס': '#f97316', 'ישראל ביתנו': '#8b5cf6', 'יהדות התורה': '#eab308', 'יש עתיד': '#ec4899' }
const FALLBACK = ['#14b8a6', '#a3e635', '#f43f5e', '#60a5fa', '#fb923c', '#c084fc']
const SEV_COL: Record<Severity, string> = { critical: '#ef4444', high: '#ef4444', moderate: '#f59e0b', low: '#38bdf8' }
const BATTLE = { swing: { col: '#f59e0b', title: 'קרב צמוד' }, tension: { col: '#ef4444', title: 'מוקד מתיחות' }, stable: { col: '#334155', title: 'מעוז יציב' } } as const
const CALL: Record<string, { side: 'l' | 'r'; y: number }> = { haifa: { side: 'l', y: 52 }, center: { side: 'l', y: 108 }, telaviv: { side: 'l', y: 166 }, jerusalem: { side: 'r', y: 222 } }
const lerp = (a: number, b: number, t: number) => Math.round(a + (b - a) * t)
const strength = (t: number) => { const a = [18, 41, 74], b = [34, 211, 238]; return `rgb(${lerp(a[0], b[0], t)},${lerp(a[1], b[1], t)},${lerp(a[2], b[2], t)})` }
const dmy = (d: string) => { const [y, m, dd] = d.split('-'); return `${dd}.${m}.${y.slice(2)}` }

export default function MapPage() {
  const { game: g } = useGame()
  const [layer, setLayer] = useState<Layer>('lead'); const [time, setTime] = useState<'poll' | 'election'>('poll'); const [pinsOn, setPinsOn] = useState(true)
  const hasElection = g.electionHistory.length > 0; const mode = hasElection && time === 'election' ? 'election' : 'poll'
  const rs = useMemo(() => regionalPoll(g, mode), [g, mode])
  const [sel, setSel] = useState(rs[0].id); const cur = rs.find(r => r.id === sel) ?? rs[0]
  const myId = g.career?.partyId ?? g.parties.filter(p => p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]?.id
  const myShare = (r: typeof rs[number]) => (r.all ?? r.shares).find(x => x.partyId === myId)?.pct ?? 0
  const colorOf = useMemo(() => { const ids = [...new Set(rs.flatMap(r => r.shares.map(s => s.partyId)))]; const m: Record<string, string> = {}; let i = 0; for (const id of ids) { const nm = r0(rs, id); m[id] = PARTY_COL[nm] ?? FALLBACK[i++ % FALLBACK.length] } return m }, [rs])
  const legend = useMemo(() => { const seen = new Map<string, string>(); for (const r of rs) for (const s of r.shares.slice(0, 3)) if (!seen.has(s.partyId)) seen.set(s.partyId, s.name); return [...seen] }, [rs])
  const pins = useMemo(() => newsPins(g), [g]); const [pin, setPin] = useState<string | null>(null); const pinned = pins.find(p => p.n.id === pin)
  const battle = useMemo(() => Object.fromEntries(rs.map(r => [r.id, battleOf(g, r.id, rs)])), [g, rs])
  const fillOf = (r: typeof rs[number]) => layer === 'lead' ? colorOf[r.top.partyId] ?? r.top.color : layer === 'mine' ? strength(Math.min(1, myShare(r) / 25)) : BATTLE[battle[r.id].kind].col
  const sorted = [...rs].sort((a, b) => myShare(b) - myShare(a))
  const sup = regionSupport(g, cur.id); const B = battle[cur.id]
  const career = !!g.career61
  const toTour = () => { tourPick.region = cur.id; go('m-field') }
  const label = (r: typeof rs[number]) => layer === 'mine' ? `${myShare(r)}%` : ''
  const pinPos = (regionId: string, idx: number): [number, number] => { const s = SHAPES.find(x => x.id === regionId)!; return [s.pin[0] + idx * 13, s.pin[1] + (idx % 2) * 9] }
  const seen: Record<string, number> = {}
  return (
    <div className="grid gap-3" data-testid="map-page">
      <div className="flex items-center justify-between gap-2"><h1 className="text-xl min-[400px]:text-2xl font-extrabold flex items-center gap-2"><MapIcon size={22} className="text-accent" aria-hidden />מפה</h1>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-line text-[11px] text-tx2 bg-black/20"><Info size={12} aria-hidden />מודל משחקי</span></div>
      <div role="tablist" aria-label="שכבות" className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-black/20 p-1" data-testid="layer-rail">{LAYERS.map(([id, l]) =>
        <button key={id} role="tab" aria-selected={layer === id} data-testid={`layer-${id}`} onClick={() => setLayer(id)} className={`min-h-[44px] rounded-lg text-[13px] font-bold ${layer === id ? 'bg-accent/20 text-accent border border-accent/50' : 'text-tx2'}`}>{l}</button>)}</div>
      {layer !== 'battle' && (
        <div className="flex items-center justify-between gap-2" data-testid="map-controls">
          <div role="group" aria-label="מקור הנתונים" className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-black/20 p-1 flex-1 max-w-[260px]">
            <button type="button" aria-pressed={mode === 'poll'} data-testid="time-poll" onClick={() => setTime('poll')} className={`min-h-[40px] rounded-lg text-xs font-bold ${mode === 'poll' ? 'bg-accent/20 text-accent' : 'text-tx2'}`}>הסקר האחרון</button>
            <button type="button" aria-pressed={mode === 'election'} disabled={!hasElection} title={hasElection ? '' : 'אין בחירות קודמות עדיין'} data-testid="time-election" onClick={() => setTime('election')} className={`min-h-[40px] rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1 disabled:opacity-50 ${mode === 'election' ? 'bg-accent/20 text-accent' : 'text-tx2'}`}>{!hasElection && <Lock size={12} aria-hidden />}הבחירות</button>
          </div>
          <button type="button" role="switch" aria-checked={pinsOn} data-testid="pins-toggle" onClick={() => setPinsOn(v => !v)} className="min-h-[44px] px-2 inline-flex items-center gap-2 text-xs font-bold"><MapPin size={16} className={pinsOn ? 'text-accent' : 'text-tx2'} aria-hidden />סיכות<span className={`w-10 h-6 rounded-full border relative transition-colors ${pinsOn ? 'bg-accent/70 border-accent' : 'bg-slate-800 border-line'}`} aria-hidden><i className={`absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all ${pinsOn ? 'end-0.5' : 'start-0.5'}`} /></span></button>
        </div>)}
      {layer === 'lead' && <div className="relative"><div className="chip-scroll pe-8" data-testid="map-legend">{legend.map(([id, nm]) => <span key={id} className="shrink-0 inline-flex items-center gap-1.5 text-[11px] px-2 min-h-[30px] rounded-full border border-line bg-black/20"><i className="w-2.5 h-2.5 rounded-sm" style={{ background: colorOf[id] }} aria-hidden />{nm}</span>)}</div><div className="pointer-events-none absolute inset-y-0 left-0 w-8" style={{ background: 'linear-gradient(to right, #0b1120, transparent)' }} aria-hidden /></div>}
      {layer === 'mine' && <div className="flex items-center gap-2 text-[11px] rounded-xl border border-line bg-black/20 px-3 min-h-[40px]" data-testid="map-scale"><span className="text-tx2">עוצמת החוזק:</span><span>נמוך 0%</span><span className="h-2 flex-1 rounded-full" style={{ background: 'linear-gradient(to left, #22d3ee, #12294a)' }} aria-hidden /><span>גבוה 25%+</span></div>}
      {layer === 'battle' && <div className="flex gap-3 flex-wrap text-[11px] rounded-xl border border-line bg-black/20 px-3 py-2" data-testid="map-battle-legend">{(['swing', 'tension', 'stable'] as const).map(k => <span key={k} className="inline-flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-full" style={{ background: BATTLE[k].col }} aria-hidden />{k === 'swing' ? 'קרב צמוד (פער <5%)' : k === 'tension' ? 'מוקד מתיחות' : 'מעוז יציב'}</span>)}</div>}
      <div className="card p-1" data-testid="map-card">
        <svg viewBox="-96 -4 396 530" className="w-full" style={{ maxHeight: 'min(380px, calc(100svh - 470px))', minHeight: 300 }} role="img" aria-label="מפה סכמטית של שבעת אזורי הארץ" data-testid="map-svg">
          <defs><filter id="glow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="#38bdf8" /></filter></defs>
          {SEA.map(w => <path key={w.id} d={w.d} fill="#0f2742" stroke="#1d4568" strokeWidth="1" />)}
          {SEA_LABELS.map(l => <text key={l.t} x={l.c[0]} y={l.c[1]} textAnchor="middle" fontSize="11" fill="#5b7595" data-testid="sea-label">{l.t}</text>)}
          {[...SHAPES].sort((a, b) => Number(a.id === sel) - Number(b.id === sel)).map(sh => { const r = rs.find(x => x.id === sh.id)!; const on = sel === sh.id; return (
            <path key={sh.id} d={sh.d} fill={fillOf(r)} fillOpacity={on ? 1 : 0.82} stroke={on ? '#fff' : '#0b1120'} strokeWidth={on ? 2.4 : 1.2} strokeLinejoin="round" filter={on ? 'url(#glow)' : undefined} role="button" tabIndex={0} aria-label={`${UI[sh.id]}`} data-testid={`region-${sh.id}`} onClick={() => setSel(sh.id)} onKeyDown={e => { if (e.key === 'Enter') setSel(sh.id) }} style={{ cursor: 'pointer' }} />) })}
          {SHAPES.filter(s => !CALL[s.id]).map(sh => { const r = rs.find(x => x.id === sh.id)!; const pct = label(r); return (
            <g key={sh.id} pointerEvents="none" data-testid={`label-${sh.id}`}><text x={sh.c[0]} y={sh.c[1]} textAnchor="middle" fontSize="17" fontWeight="800" fill="#fff" stroke="#0b1120" strokeWidth="3.5" paintOrder="stroke">{UI[sh.id]}</text>
              {pct && <text x={sh.c[0]} y={sh.c[1] + 17} textAnchor="middle" fontSize="14" fill="#fff" stroke="#0b1120" strokeWidth="3.5" paintOrder="stroke">{pct}</text>}</g>) })}
          {SHAPES.filter(s => CALL[s.id]).map(sh => { const r = rs.find(x => x.id === sh.id)!; const cl = CALL[sh.id]; const pct = label(r); const w = Math.max(62, UI[sh.id].length * 9.6 + 18); const h = pct ? 40 : 26; const x = cl.side === 'l' ? -4 - w : 212; const lx = cl.side === 'l' ? x + w : x
            return (<g key={sh.id} data-testid={`callout-${sh.id}`} onClick={() => setSel(sh.id)} style={{ cursor: 'pointer' }}>
              <line x1={lx} y1={cl.y} x2={sh.c[0]} y2={sh.c[1]} stroke="#7dd3fc" strokeWidth="1" strokeOpacity=".7" /><circle cx={sh.c[0]} cy={sh.c[1]} r="2.5" fill="#fff" />
              <rect x={x} y={cl.y - h / 2} width={w} height={h} rx="8" fill="#0b1120" fillOpacity=".92" stroke={sel === sh.id ? '#38bdf8' : '#334155'} strokeWidth={sel === sh.id ? 1.8 : 1} />
              <text x={x + w / 2} y={cl.y + (pct ? -3 : 6)} textAnchor="middle" fontSize="15" fontWeight="800" fill="#fff">{UI[sh.id]}</text>{pct && <text x={x + w / 2} y={cl.y + 13} textAnchor="middle" fontSize="13" fill="#bae6fd">{pct}</text>}</g>) })}
          {pinsOn && pins.map(p => { const i = (seen[p.regionId] = (seen[p.regionId] ?? -1) + 1); const [x, y] = pinPos(p.regionId, i); const on = pin === p.n.id; return (
            <g key={p.n.id} role="button" tabIndex={0} aria-label={`כותרת: ${p.n.headline}`} data-testid="news-pin" data-sev={p.n.severity} onClick={() => { setPin(p.n.id); setSel(p.regionId) }} onKeyDown={e => { if (e.key === 'Enter') setPin(p.n.id) }} style={{ cursor: 'pointer' }}>
              <circle cx={x} cy={y} r={on ? 10 : 6.5} fill="none" stroke="#fff" strokeOpacity={on ? 1 : 0} strokeWidth="1.5" /><circle cx={x} cy={y} r="5.5" fill={SEV_COL[p.n.severity]} stroke="#fff" strokeWidth="1.2" /><circle cx={x} cy={y} r="17" fill="transparent" /></g>) })}
        </svg>
      </div>
      {layer === 'lead' && (
        <section className="card p-3 grid gap-2" data-testid="region-card">
          <div className="flex items-center justify-between"><h2 className="font-extrabold text-sm">{UI[cur.id]} · פילוח</h2><span className="px-2.5 py-0.5 rounded-full border border-sky-500/40 bg-sky-500/10 text-sky-300 text-[11px] font-bold">{mode === 'election' ? 'בחירות' : 'סקר אחרון'}</span></div>
          <ul className="grid gap-1.5" data-testid="region-shares">{cur.shares.map(s => <li key={s.partyId} className="flex items-center gap-2 text-[13px]"><i className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: colorOf[s.partyId] }} aria-hidden /><span className="w-24 shrink-0 truncate">{s.name}</span><span className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden" dir="ltr"><span className="block h-full rounded-full" style={{ width: `${Math.min(100, s.pct * 2.2)}%`, background: colorOf[s.partyId] }} /></span><b className="num w-12 text-end" dir="ltr">{s.pct}%</b></li>)}</ul>
          {career && <p className="text-xs rounded-lg border border-accent/40 bg-accent/10 px-2.5 py-1.5" data-testid="my-here">החוזק שלך כאן: <b className="num" dir="ltr">{myShare(cur)}%</b>{sup.bonus > 0 ? ` (+${sup.bonus} מסיורים)` : ''}</p>}
        </section>)}
      {layer === 'mine' && (() => { const tier = sorted.findIndex(x => x.id === cur.id) < 3 ? 'מעוז שלך' : 'פוטנציאל צמיחה'; return (
        <section className="card p-3 grid gap-2.5" data-testid="mine-card">
          <div className="flex items-center justify-between"><h2 className="font-extrabold text-sm">{UI[cur.id]} · <span data-testid="tier">{tier}</span> ({myShare(cur)}%)</h2></div>
          <div className="flex gap-2 flex-wrap text-[11px]"><span className="px-2 py-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-300" data-testid="strongest">החזק ביותר: {UI[sorted[0].id]} {myShare(sorted[0])}%</span><span className="px-2 py-1 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-300" data-testid="weakest">החלש ביותר: {UI[sorted[sorted.length - 1].id]} {myShare(sorted[sorted.length - 1])}%</span>{sup.bonus > 0 && <span className="px-2 py-1 rounded-full border border-line">+{sup.bonus} מסיורים</span>}</div>
          {career && <Btn variant="primary" className="min-h-[44px]" data-testid="to-tour" onClick={toTour}><Compass size={16} aria-hidden />לסיור בשטח</Btn>}
        </section>) })()}
      {layer === 'battle' && (
        <section className="card p-3 grid gap-2.5" data-testid="battle-card" data-kind={B.kind}>
          <div className="flex items-center justify-between gap-2 flex-wrap"><h2 className="font-extrabold text-sm flex items-center gap-1.5">{B.kind === 'stable' ? <Target size={16} aria-hidden /> : <AlertTriangle size={16} style={{ color: BATTLE[B.kind].col }} aria-hidden />}{UI[cur.id]} · {BATTLE[B.kind].title}</h2>
            {B.multiplier > 1 && <span className="px-2.5 py-0.5 rounded-full border border-amber-500/50 bg-amber-500/10 text-amber-300 text-[11px] font-bold num" data-testid="mult">מכפיל סיור ×{B.multiplier}</span>}</div>
          <div className="grid gap-1 text-[13px]"><div><span className="text-tx2">פער בצמרת: </span><b className="num" dir="ltr">{B.gap}%</b> ({B.first} מול {B.second})</div><div><span className="text-tx2">נושא בוער: </span>{B.issue}</div></div>
          {career && <Btn variant="primary" className="min-h-[44px]" data-testid="battle-tour" onClick={toTour}><Compass size={16} aria-hidden />צא לסיור ממוקד ב{UI[cur.id]}</Btn>}
        </section>)}
      <p className="text-[11px] text-tx2" data-testid="map-note">המפה היא מודל משחקי, לא נתוני בחירות אמיתיים: ההנחות לגבי האזורים הן הנחות עבודה (לא מאומתות), הצורות סכמטיות והסיכות ממקמות כותרות לפי קטגוריה באופן בדיוני.</p>
      {pinned && <Modal open onClose={() => setPin(null)} title="כותרת">
        <div className="grid gap-2.5" data-testid="pin-card">
          <div className="flex items-center gap-1.5 flex-wrap"><SevBadge s={pinned.n.severity} /><span className="px-2 py-0.5 rounded-full text-[11px] font-bold border border-sky-500/40 bg-sky-500/10 text-sky-300">{outletNameFor(pinned.n)}</span><span className="px-2 py-0.5 rounded-full text-[11px] border border-line text-tx2">{UI[pinned.regionId]}</span><span className="ms-auto text-[11px] text-tx2 num" dir="ltr">{dmy(pinned.n.date)}</span></div>
          <h3 className="font-extrabold text-base leading-snug">{pinned.n.headline}</h3><p className="text-sm text-tx2 line-clamp-2">{pinned.n.summary}</p>
          <Btn variant="primary" className="min-h-[44px]" data-testid="pin-news" onClick={() => { setPin(null); go('news') }}>לכתבה המלאה בחדשות</Btn>
          <p className="text-[11px] text-tx2">מיקום הכותרת על המפה הוא סימולציה בדיונית.</p>
        </div></Modal>}
    </div>)
}
function r0(rs: ReturnType<typeof regionalPoll>, id: string) { for (const r of rs) { const s = r.shares.find(x => x.partyId === id); if (s) return s.name } return '' }
