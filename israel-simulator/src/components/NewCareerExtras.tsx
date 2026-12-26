import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import type { GameState, Opening61, Difficulty61, Background61 } from '../types'
import { BASE_CONTACTS, isSittingMk } from '../engine/contactsRoster'
import { previewCareerStart } from '../engine/careerPreview'
import { AXIS_KEYS, axesFromLean, type PlayerAxes } from '../engine/playerAxes'

const CAT_HE: Record<string, string> = { business: 'עסקים', union_civic: 'ארגונים וחברה', influencer: 'רשת', former_mk: 'ח"כ לשעבר', security: 'ביטחון', academia: 'אקדמיה' }
const AX_HE: Record<string, [string, string, string]> = { security: ['ביטחון', 'יונית', 'ניצית'], religion: ['דת ומדינה', 'חילונית', 'דתית'], economy: ['כלכלה', 'חברתית', 'שוק חופשי'], judiciary: ['משפט', 'אקטיביזם', 'איפוק שיפוטי'] }

/** Searchable list of the 149 real public figures (not sitting MKs): picks the figure the player becomes. */
export function PublicFigurePicker({ g, value, onPick }: { g: GameState; value: string; onPick: (id: string, name: string, female: boolean, lean: number) => void }) {
  const [q, setQ] = useState('')
  const rows = useMemo(() => BASE_CONTACTS.filter(c => c.isRealPerson && c.cat in CAT_HE && !isSittingMk(g, c.name)), [g])
  const list = rows.filter(c => !q.trim() || `${c.name} ${c.role} ${CAT_HE[c.cat]}`.includes(q.trim())).slice(0, 60)
  return (
    <div className="grid gap-2" data-testid="public-figure-picker">
      <input className="input" type="search" aria-label="חיפוש איש ציבור" placeholder="חיפוש לפי שם או תחום…" value={q} onChange={e => setQ(e.target.value)} />
      <div className="text-[11px] text-tx2" aria-live="polite">{list.length} מתוך {rows.length}</div>
      <ul className="grid gap-1.5 max-h-[40vh] overflow-y-auto pe-1" role="radiogroup" aria-label="בחירת איש ציבור">
        {list.map(c => <li key={c.id}><button role="radio" aria-checked={value === c.id} data-testid="public-figure-card" data-id={c.id} onClick={() => onPick(c.id, c.name, c.g === 'f', c.lean)} className={`relative w-full text-start card p-2.5 min-h-[56px] grid ${value === c.id ? '!border-2 !border-[#38bdf8] bg-[#38bdf8]/10' : ''}`}>
          <b className="text-sm truncate">{c.name}</b><span className="text-[11px] text-tx2 truncate">{CAT_HE[c.cat]} · {c.role}</span>
          {value === c.id && <span aria-hidden className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-[#38bdf8] text-[#0b1120] grid place-items-center"><Check size={13} strokeWidth={3} /></span>}
        </button></li>)}
      </ul>
    </div>
  )
}

/** Four personal axes (1-10), starting-world pick and the live starting-stats preview. */
export function NewCareerExtras({ g, opening, difficulty, background, partyId, personId, figId, figLean, axes, setAxes, scenario, setScenario }: {
  g: GameState; opening: Opening61; difficulty: Difficulty61; background: Background61; partyId: string; personId: string; figId: string; figLean?: number
  axes: PlayerAxes | undefined; setAxes: (a: PlayerAxes | undefined) => void; scenario: 'gov38' | 'blank' | 'unity'; setScenario: (s: 'gov38' | 'blank' | 'unity') => void
}) {
  const pv = useMemo(() => { try { return previewCareerStart({ opening, difficulty, background, partyId: partyId || undefined, personId: personId || undefined, publicFigureId: figId || undefined, playerAxes: axes }) } catch { return null } }, [opening, difficulty, background, partyId, personId, figId, axes])
  return (
    <section className="rounded-2xl border border-line bg-[#131c31] p-3 grid gap-3" data-testid="career-extras">
      <label className="grid gap-1"><span className="text-xs text-tx2">עולם פתיחה</span>
        <select aria-label="עולם פתיחה" data-testid="career-scenario" className="input" value={scenario} onChange={e => setScenario(e.target.value as 'gov38' | 'blank' | 'unity')}>
          <option value="gov38">הממשלה ה-38</option><option value="blank">בחירות ריקות</option><option value="unity">ממשלת אחדות לאומית</option></select></label>
      <div className="grid gap-2" data-testid="axes-card">
        <div className="flex items-center justify-between gap-2"><b className="text-sm">הצירים האישיים שלכם</b>
          <button type="button" data-testid="axes-toggle" className="min-h-[44px] px-3 rounded-full border border-line bg-white/5 text-[12px] font-semibold" onClick={() => setAxes(axes ? undefined : (figId && figLean !== undefined ? axesFromLean(g, figLean) : { security: 5, religion: 5, economy: 5, judiciary: 5 }))}>{axes ? 'ביטול התאמה' : 'התאמה אישית'}</button></div>
        {axes && AXIS_KEYS.map(k => <label key={k} className="grid gap-0.5"><span className="flex justify-between text-[12px]"><b>{AX_HE[k][0]}</b><span className="num" dir="ltr">{axes[k]}</span></span>
          <input type="range" min={1} max={10} step={1} aria-label={AX_HE[k][0]} data-testid={`axis-${k}`} className="w-full min-h-[44px]" value={axes[k]} onChange={e => setAxes({ ...axes, [k]: Number(e.target.value) })} />
          <span className="flex justify-between text-[10.5px] text-tx2"><span>{AX_HE[k][1]}</span><span>{AX_HE[k][2]}</span></span></label>)}
      </div>
      {pv && <div className="grid grid-cols-3 gap-2 text-center" data-testid="career-preview" aria-live="polite">
        <div className="card p-2"><div className="text-[11px] text-tx2">אמון הציבור</div><b className="num">{pv.trust}</b></div>
        <div className="card p-2"><div className="text-[11px] text-tx2">השפעה</div><b className="num">{pv.influence}</b></div>
        <div className="card p-2"><div className="text-[11px] text-tx2">קופה</div><b className="num">{pv.funds}K</b></div>
        <div className="col-span-3 text-[11px] text-tx2">{pv.actionsLabel}</div></div>}
    </section>
  )
}
