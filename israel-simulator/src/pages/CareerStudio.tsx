import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, PageTitle, Tabs } from '../components/ui'
import { FOREIGN_ACTORS, ensureNation } from '../engine/nation'
import { go } from '../utils/useRoute'
import type { GameState } from '../types'

/** 62-B: the Architect as a "studio" inside a career. Six topic tabs; every change goes through the same ARCHITECT_OP pipeline (logged, undoable)
 *  and marks the career as directed. "חזרה למצב שחקן" leaves the studio and resumes the simulation. */
type Tab = 'economy' | 'security' | 'foreign' | 'politics' | 'events' | 'news'
const TABS: { id: Tab; label: string }[] = [{ id: 'economy', label: 'כלכלה' }, { id: 'security', label: 'ביטחון' }, { id: 'foreign', label: 'יחסי חוץ' }, { id: 'politics', label: 'פוליטיקה' }, { id: 'events', label: 'אירועים' }, { id: 'news', label: 'חדשות' }]

function Slider({ label, value, min, max, step = 1, onApply, tid }: { label: string; value: number; min: number; max: number; step?: number; onApply: (v: number) => void; tid: string }) {
  const [v, setV] = useState(value)
  const dirty = Math.abs(v - value) > 1e-9
  return (
    <div className="grid gap-1 py-2 border-b border-line" data-testid={tid}>
      <div className="flex items-center justify-between text-sm"><span className="font-semibold">{label}</span><span className="text-tx2">עכשיו <bdi dir="ltr">{value}</bdi></span></div>
      <div className="flex items-center gap-2">
        <input type="range" aria-label={label} className="flex-1 min-h-[44px]" min={min} max={max} step={step} value={v} onChange={e => setV(Number(e.target.value))} />
        <output className="w-14 text-center font-bold" dir="ltr">{v}</output>
        <Btn size="sm" variant="primary" className="min-h-[44px]" disabled={!dirty} onClick={() => onApply(v)}>החל</Btn>
      </div>
    </div>)
}

const ECON: { key: 'inflation' | 'unemployment' | 'gdpGrowth' | 'deficit' | 'costOfLiving'; label: string; min: number; max: number; step: number }[] = [
  { key: 'inflation', label: 'אינפלציה (%)', min: -2, max: 20, step: 0.1 }, { key: 'unemployment', label: 'אבטלה (%)', min: 1, max: 25, step: 0.1 },
  { key: 'gdpGrowth', label: 'צמיחה (%)', min: -10, max: 12, step: 0.1 }, { key: 'deficit', label: 'גירעון (% תוצר)', min: -3, max: 15, step: 0.1 }, { key: 'costOfLiving', label: 'יוקר המחיה (מדד)', min: 50, max: 200, step: 1 },
]
const EVENTS: { kind: 'war' | 'economic_crisis' | 'scandal' | 'disaster' | 'protest' | 'diplomatic'; label: string }[] = [
  { kind: 'war', label: 'מלחמה / הסלמה' }, { kind: 'economic_crisis', label: 'משבר כלכלי' }, { kind: 'scandal', label: 'פרשה פוליטית' }, { kind: 'disaster', label: 'אסון טבע' }, { kind: 'protest', label: 'גל מחאה' }, { kind: 'diplomatic', label: 'פריצת דרך דיפלומטית' }]

export default function CareerStudio({ onAdvanced }: { onAdvanced: () => void }) {
  const { game: g, architectOp, exitArchitect, undo, redo } = useGame()
  const [tab, setTab] = useState<Tab>('economy')
  const [intensity, setIntensity] = useState(2); const [months, setMonths] = useState(6)
  const [headline, setHeadline] = useState(''); const [cat, setCat] = useState<'politics' | 'security' | 'economy' | 'society' | 'foreign'>('politics'); const [sev, setSev] = useState<'low' | 'moderate' | 'high' | 'critical'>('moderate')
  const [err, setErr] = useState('')
  const a = g.architect!; const n = ensureNation(g as GameState)
  const run = (op: Record<string, unknown>, label: string) => architectOp(op, label)
  const back = () => { exitArchitect(true); go('month') }
  return (
    <div className="grid gap-3" data-testid="career-studio">
      <PageTitle title="סטודיו במאי" sub={`${a.ops} שינויים · הסימולציה מושהית`} right={<Badge tone="warn">מצב במאי</Badge>} />
      <div className="card p-3 grid gap-2 border border-fuchsia-400/40">
        <p className="text-sm">אתם משנים את העולם בזמן שהקריירה מושהית. כל שינוי נרשם ביומן, אפשר לבטל, והקריירה תסומן כ"בוימה" (לא נספרת באתגר השבועי).</p>
        <div className="flex gap-2 flex-wrap">
          <Btn variant="primary" className="min-h-[48px] flex-1" onClick={back} data-testid="studio-back">חזרה למצב שחקן</Btn>
          <Btn className="min-h-[48px]" onClick={() => undo()}>ביטול</Btn><Btn className="min-h-[48px]" onClick={() => redo()}>שחזור</Btn>
        </div>
      </div>
      <Tabs tabs={TABS} value={tab} onChange={t => { setTab(t); setErr('') }} />
      {tab === 'economy' && <Card title="כלכלה" ><div data-testid="studio-economy">
        {ECON.map(e => <Slider key={e.key + g.economy[e.key]} tid={`s-${e.key}`} label={e.label} value={Number(g.economy[e.key])} min={e.min} max={e.max} step={e.step} onApply={v => run({ op: 'setEconomy', key: e.key, value: v }, e.label)} />)}
        <Slider key={'eco' + g.indicators.economyCondition} tid="s-economyCondition" label="מצב הכלכלה (0–100)" value={g.indicators.economyCondition} min={0} max={100} onApply={v => run({ op: 'setIndicator', key: 'economyCondition', value: v }, 'מצב הכלכלה')} /></div></Card>}
      {tab === 'security' && <Card title="ביטחון"><div data-testid="studio-security">
        {([['threat', 'רמת איום'], ['readiness', 'כוננות'], ['confidence', 'אמון הציבור בביטחון'], ['cabinetUnity', 'אחדות הקבינט']] as const).map(([k, l]) => <Slider key={k + n.security[k]} tid={`s-${k}`} label={l} value={Math.round(n.security[k])} min={0} max={100} onApply={v => run({ op: 'setSecurity', key: k, value: v }, l)} />)}
        <Slider key={'sc' + g.indicators.securityCondition} tid="s-securityCondition" label="מצב ביטחוני (0–100)" value={g.indicators.securityCondition} min={0} max={100} onApply={v => run({ op: 'setIndicator', key: 'securityCondition', value: v }, 'מצב ביטחוני')} /></div></Card>}
      {tab === 'foreign' && <Card title="יחסי חוץ"><div data-testid="studio-foreign">
        {FOREIGN_ACTORS.map(f => <Slider key={f.id + n.foreign[f.id]?.relation} tid={`s-f-${f.id}`} label={`${f.name}: יחסים`} value={Math.round(n.foreign[f.id]?.relation ?? 0)} min={-100} max={100} onApply={v => run({ op: 'setForeign', actorId: f.id, key: 'relation', value: v }, `יחסי חוץ: ${f.name}`)} />)}
        <Slider key={'ir' + g.indicators.intlRelations} tid="s-intlRelations" label="מעמד בינלאומי (0–100)" value={g.indicators.intlRelations} min={0} max={100} onApply={v => run({ op: 'setIndicator', key: 'intlRelations', value: v }, 'מעמד בינלאומי')} /></div></Card>}
      {tab === 'politics' && <Card title="פוליטיקה"><div data-testid="studio-politics">
        <Slider key={'cs' + g.indicators.coalitionStability} tid="s-coalitionStability" label="יציבות הקואליציה (0–100)" value={g.indicators.coalitionStability} min={0} max={100} onApply={v => run({ op: 'setIndicator', key: 'coalitionStability', value: v }, 'יציבות הקואליציה')} />
        <Slider key={'pt' + g.indicators.publicTrust} tid="s-publicTrust" label="אמון הציבור בממשלה (0–100)" value={g.indicators.publicTrust} min={0} max={100} onApply={v => run({ op: 'setIndicator', key: 'publicTrust', value: v }, 'אמון הציבור')} />
        <h3 className="font-bold text-sm mt-3">אחוזי תמיכה בסקר</h3>
        {g.parties.filter(p => p.kind !== 'faction' && p.popularity > 0).sort((x, y) => y.popularity - x.popularity).slice(0, 8).map(p => <Slider key={p.id + p.popularity} tid={`s-pop-${p.id}`} label={p.hebrewName} value={Math.round(p.popularity * 10) / 10} min={0} max={50} step={0.5} onApply={v => run({ op: 'setPopularity', partyId: p.id, pct: v }, `סקר: ${p.hebrewName}`)} />)}</div></Card>}
      {tab === 'events' && <Card title="אירועים אקראיים"><div data-testid="studio-events">
        <p className="text-xs text-tx2 mb-2">מזריקים אירוע, והעולם מחליט איך הוא מתפתח.</p>
        <label className="grid gap-1 text-xs text-tx2">עוצמה: {intensity}<input type="range" aria-label="עוצמה" min={1} max={3} value={intensity} onChange={e => setIntensity(Number(e.target.value))} className="min-h-[44px]" /></label>
        <label className="grid gap-1 text-xs text-tx2">משך (חודשים): {months}<input type="range" aria-label="משך" min={1} max={24} value={months} onChange={e => setMonths(Number(e.target.value))} className="min-h-[44px]" /></label>
        <div className="grid grid-cols-2 gap-2 mt-2">{EVENTS.map(e => <Btn key={e.kind} className="min-h-[48px]" onClick={() => run({ op: 'injectEvent', kind: e.kind, intensity, durationMonths: months }, e.label)}>{e.label}</Btn>)}</div></div></Card>}
      {tab === 'news' && <Card title="חדשות"><form data-testid="studio-news" className="grid gap-2" onSubmit={e => { e.preventDefault(); setErr(''); if (run({ op: 'injectNews', headline, category: cat, severity: sev }, 'כותרת')) setHeadline('') ; else setErr('הכותרת לא נקלטה. בדקו אורך וכללי בטיחות.') }}>
        <input className="input min-h-[44px]" aria-label="כותרת" placeholder="כותרת חדשותית (בדיונית)" maxLength={110} value={headline} onChange={e => setHeadline(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <select className="input" aria-label="קטגוריה" value={cat} onChange={e => setCat(e.target.value as typeof cat)}><option value="politics">פוליטיקה</option><option value="security">ביטחון</option><option value="economy">כלכלה</option><option value="society">חברה</option><option value="foreign">חוץ</option></select>
          <select className="input" aria-label="חומרה" value={sev} onChange={e => setSev(e.target.value as typeof sev)}><option value="low">נמוכה</option><option value="moderate">בינונית</option><option value="high">גבוהה</option><option value="critical">קריטית</option></select></div>
        {err && <div className="text-xs text-warn" role="alert">{err}</div>}
        <Btn type="submit" variant="primary" className="min-h-[48px]" disabled={headline.trim().length < 6}>פרסום הכותרת</Btn>
        <p className="text-[11px] text-tx2">כותרות על אנשים אמיתיים עוברות את אותו סינון בטיחות כמו כל טקסט במשחק.</p></form></Card>}
      <Btn size="sm" className="min-h-[44px]" onClick={onAdvanced}>כלי במאי מתקדמים (עריכה מלאה)</Btn>
    </div>)
}
