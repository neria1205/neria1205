import { outletNameFor } from '../engine/media'
import { useMemo, useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Card, PageTitle } from '../components/ui'
import { regionalPoll, REG } from '../engine/regions'
import { regionSupport } from '../engine/social'

/** Our own schematic map of 7 regions (stylised areas, not cartography). Layers: who leads / my strength / neighbours. Slider: last election ↔ latest poll. News pins show where this month's headlines happened. */
type Layer = 'lead' | 'mine' | 'near'
const LAYERS: [Layer, string][] = [['lead', 'מי מוביל'], ['mine', 'החוזק שלי'], ['near', 'השכנות']]
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
const CAT_REGION: Record<string, string[]> = { security: ['north', 'south', 'judea'], economy: ['telaviv', 'center', 'haifa'], politics: ['jerusalem', 'telaviv', 'center'], society: ['south', 'jerusalem', 'haifa'], foreign: ['north', 'jerusalem', 'telaviv'] }

export default function MapPage() {
  const { game: g } = useGame()
  const [t, setT] = useState(1); const [layer, setLayer] = useState<Layer>('lead')
  const mode = t === 0 ? 'election' : 'poll'; const hasElection = g.electionHistory.length > 0
  const rs = useMemo(() => regionalPoll(g, hasElection ? mode : 'poll'), [g, mode, hasElection])
  const [sel, setSel] = useState(rs[0].id); const cur = rs.find(r => r.id === sel) ?? rs[0]
  const myId = g.career?.partyId ?? g.parties.filter(p => p.kind !== 'faction').sort((a, b) => b.seats - a.seats)[0]?.id
  const myShare = (r: typeof rs[number]) => r.shares.find(x => x.partyId === myId)?.pct ?? 0
  const maxMine = Math.max(1, ...rs.map(myShare))
  const pts = (id: string) => (REG.regions.find(r => r.id === id)?.points ?? '').split(' ')
  const neighbours = (id: string) => rs.filter(o => o.id !== id && pts(o.id).filter(p => pts(id).includes(p)).length >= 2).map(o => o.id)
  const nb = neighbours(sel)
  const pins = g.news.slice(0, 5).map(n => { const opts = CAT_REGION[n.category] ?? CAT_REGION.politics; const rid = opts[hash(n.id) % opts.length]; const r = rs.find(x => x.id === rid)!; const o = hash(n.id + 'x') % 24 - 12; return { n, r, x: r.label[0] + o, y: r.label[1] - 22 + (hash(n.id + 'y') % 14) } })
  const [pin, setPin] = useState<string | null>(null); const pinned = pins.find(p => p.n.id === pin)
  const fillOf = (r: typeof rs[number]) => layer === 'lead' ? { fill: r.top.color, op: sel === r.id ? 0.95 : 0.6 }
    : layer === 'mine' ? { fill: g.parties.find(p => p.id === myId)?.color ?? '#3b82f6', op: 0.15 + 0.8 * (myShare(r) / maxMine) }
      : { fill: nb.includes(r.id) ? '#f59e0b' : r.id === sel ? '#3b82f6' : '#334155', op: r.id === sel || nb.includes(r.id) ? 0.85 : 0.5 }
  const sup = regionSupport(g, cur.id)
  return (
    <div className="grid gap-3" data-testid="map-page">
      <PageTitle title="מפה" sub="שבעה אזורים (מפה סכמטית, מודל משחקי)" />
      <div className="flex gap-1.5" role="tablist" aria-label="שכבות">{LAYERS.map(([id, l]) => <button key={id} role="tab" aria-selected={layer === id} data-testid={`layer-${id}`} onClick={() => setLayer(id)} className={`btn min-h-[44px] flex-1 ${layer === id ? 'btn-primary' : ''}`}>{l}</button>)}</div>
      <label className="grid gap-1 text-xs text-tx2" data-testid="time-slider">
        <span className="flex justify-between"><span className={t === 0 ? 'text-tx font-bold' : ''}>הבחירות</span><span className={t === 1 ? 'text-tx font-bold' : ''}>הסקר האחרון</span></span>
        <input type="range" min={0} max={1} step={1} value={t} aria-label="ציר זמן: הבחירות או הסקר האחרון" onChange={e => setT(Number(e.target.value))} />
        {!hasElection && <span>אין עדיין תוצאות בחירות בהיסטוריה, מוצג הסקר.</span>}</label>
      <Card pad={false}>
        <svg viewBox="30 0 220 530" className="w-full max-h-[62vh]" role="img" aria-label="מפה סכמטית של שבעת אזורי הארץ">
          {rs.map(r => { const f = fillOf(r); return (
            <g key={r.id} tabIndex={0} role="button" aria-label={`${r.name}: ${r.top.name} ${r.top.pct}%`} data-testid={`region-${r.id}`} onClick={() => setSel(r.id)} onKeyDown={e => { if (e.key === 'Enter') setSel(r.id) }} style={{ cursor: 'pointer' }}>
              <polygon points={r.points} fill={f.fill} fillOpacity={f.op} stroke={sel === r.id ? '#fff' : '#0b1020'} strokeWidth={sel === r.id ? 3 : 1.5} />
              <text x={r.label[0]} y={r.label[1]} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff" stroke="#0b1020" strokeWidth="2.5" paintOrder="stroke">{r.short}</text>
              <text x={r.label[0]} y={r.label[1] + 14} textAnchor="middle" fontSize="11" fill="#fff" stroke="#0b1020" strokeWidth="2.5" paintOrder="stroke">{layer === 'mine' ? `${myShare(r)}%` : `${r.top.pct}%`}</text>
            </g>) })}
          {pins.map(p => <g key={p.n.id} role="button" tabIndex={0} aria-label={`כותרת: ${p.n.headline}`} data-testid="news-pin" onClick={() => setPin(pin === p.n.id ? null : p.n.id)} onKeyDown={e => { if (e.key === 'Enter') setPin(p.n.id) }} style={{ cursor: 'pointer' }}><circle cx={p.x} cy={p.y} r={7} fill="#ef4444" stroke="#fff" strokeWidth="1.5" /><text x={p.x} y={p.y + 3.5} textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">!</text></g>)}
        </svg>
      </Card>
      {pinned && <Card title={pinned.n.headline}><div className="text-xs text-tx2" data-testid="pin-card">{pinned.r.name} · {outletNameFor(pinned.n)} · {pinned.n.date}<p className="mt-1">{pinned.n.summary}</p></div></Card>}
      <Card title={`${cur.name}: פילוח`} actions={<Badge tone="info">{mode === 'election' && hasElection ? 'בחירות' : 'סקר'}</Badge>}>
        <ul className="grid gap-1.5" data-testid="region-shares">{cur.shares.map(s => <li key={s.partyId} className="flex items-center gap-2 text-sm"><i className="w-3 h-3 rounded-full" style={{ background: s.color }} /><span className="flex-1">{s.name}</span><b dir="ltr">{s.pct}%</b></li>)}</ul>
        {g.career61 && <p className="text-xs text-tx2 mt-2">החוזק שלכם כאן: <b dir="ltr">{myShare(cur)}%</b>{sup.bonus > 0 ? ` (+${sup.bonus} מסיורים)` : ''}{nb.length ? ` · שכנות: ${nb.map(id => rs.find(r => r.id === id)?.name).join(', ')}` : ''}</p>}
      </Card>
      <p className="text-[11px] text-tx2">המפה היא מודל משחקי: ההנחות לגבי האזורים הן הנחות עבודה (לא מאומתות) ואינן נתוני בחירות אמיתיים. הסיכות ממקמות כותרות לפי קטגוריה באופן בדיוני.</p>
    </div>)
}
