import { useState } from 'react'
import { go } from '../utils/useRoute'
import { useGame } from '../store/gameStore'
import { Badge, Card, Btn, Bar, Empty, PageTitle, Stat } from '../components/ui'
import { advanceWeeks } from '../engine/tickClient'
import { availableActions, stageGoal, STAGE_LABEL, STAGE_ORDER } from '../engine/career'

export default function Career() {
  const { game: g, apply, act } = useGame()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [pick, setPick] = useState('')
  const c = g.career
  const inSim = g.phase === 'simulation'
  const ff = async (n: number) => { setBusy(true); const r = await advanceWeeks(g, n); setBusy(false); act(() => ({ state: r.state, message: `התקדמו ${r.weeks} שבועות` })) }
  if (!c) return (
    <div className="space-y-3">
      <PageTitle title="קריירה" sub="מפעיל/ה אנונימי/ת עד ראשות הממשלה" />
      <Card title="התחלת קריירה">
        <p className="text-sm text-tx2 mb-3">מתחילים כפעיל/ה לא מוכר/ת ומטפסים: מפלגה, מועצה, רשימה, כנסת, תפקיד, הנהגה. אין מספר תורות קבוע — הקידום תלוי בהישגים ובנסיבות.</p>
        <input aria-label="שם הדמות שלך" className="input w-full mb-3" placeholder="שם הדמות שלך" value={name} onChange={e => setName(e.target.value)} />
        <Btn variant="primary" disabled={!name.trim()} onClick={() => apply({ type: 'CAREER_START', name: name.trim() }, 'הקריירה התחילה')}>התחל קריירה</Btn>
      </Card>
    </div>
  )
  const goal = stageGoal(g)
  const acts = availableActions(g)
  const parties = g.parties.filter(p => p.seats > 0 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)
  const party = g.parties.find(p => p.id === c.partyId)
  return (
    <div className="space-y-3">
      <PageTitle title={`קריירה – ${c.name}`} sub={`${STAGE_LABEL[c.subStage]} (${c.subStage}) · שבוע ${c.weeks}${party ? ` · ${party.hebrewName}` : ''}`} />
      {c.legacy && <Card title="מורשת"><p className="text-sm">{c.legacy.text}</p></Card>}
      <div className="flex gap-1 overflow-x-auto pb-1" aria-label="שלבי הקריירה">
        {STAGE_ORDER.map(st => <Badge key={st} tone={st === c.subStage ? 'ok' : STAGE_ORDER.indexOf(st) <= STAGE_ORDER.indexOf(c.peak) ? 'info' : 'mute'}>{st}</Badge>)}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="נק׳ פעולה" value={c.apLeft} />
        <Stat label="הכרות" value={c.recognition} digits={0} />
        <Stat label="יושרה" value={c.integrity} digits={0} />
        <Stat label="השפעה" value={c.influence} digits={0} />
        <Stat label='קרבה ליו"ר' value={c.closeness} digits={0} />
        <Stat label="מוניטין" value={c.reputation} digits={0} />
      </div>
      <Card title="היעד הנוכחי">
        <p className="text-sm text-tx2 mb-2">{goal.text}</p>
        {goal.bars.map(b => <div key={b.label} className="mb-2"><div className="text-sm mb-1">{b.label}: {Math.round(b.value * 10) / 10} / {b.max}</div><Bar value={b.value} max={b.max} /></div>)}
        {c.tier === 3 && <Btn className="mt-1" onClick={() => go('parties')}>למרכז המפלגה</Btn>}
      </Card>
      {!c.legacy && <Card title="פעולות">
        {c.subStage === '1.2' && !c.partyId && (
          <div className="mb-3 grid gap-2">
            <select className="input" aria-label="בחרו מפלגה" value={pick} onChange={e => setPick(e.target.value)}><option value="">בחרו מפלגה…</option>{parties.map(p => <option key={p.id} value={p.id}>{p.hebrewName} ({p.seats})</option>)}</select>
            <Btn variant="primary" disabled={!pick || c.apLeft < 1} onClick={() => apply({ type: 'CAREER_ACT', act: 'joinParty', partyId: pick })}>הצטרף/י למפלגה</Btn>
          </div>
        )}
        <div className="grid gap-2">
          {acts.filter(a => a.id !== 'joinParty').map(a => (
            <Btn key={a.id} disabled={!!a.blocked} title={a.blocked} onClick={() => apply({ type: 'CAREER_ACT', act: a.id })}>
              <span className="flex w-full flex-col gap-0.5 text-start"><span className="flex justify-between gap-2"><b>{a.label}</b><span className="text-tx2 text-xs">{a.ap} נק׳</span></span><span className="text-tx2 text-xs">{a.blocked || a.hint}</span></span>
            </Btn>
          ))}
        </div>
        <Btn variant="primary" className="mt-3 w-full" disabled={!inSim} onClick={() => apply({ type: 'ADVANCE_WEEK' })}>התקדם שבוע</Btn>
        <Btn className="mt-2 w-full" disabled={!inSim || busy} onClick={() => ff(12)}>{busy ? 'מחשב…' : 'התקדם 12 שבועות (ברקע)'}</Btn>
        {!inSim && <p className="text-xs text-tx2 mt-2">כרגע אין שלב סימולציה (בחירות/הרכבת ממשלה). עברו לדף הבחירות כדי להמשיך.</p>}
      </Card>}
      <Card title="יומן">
        {c.history.length === 0 ? <Empty>עוד לא עשית כלום</Empty> : <ul className="text-sm space-y-1">{c.history.slice(0, 15).map((h, i) => <li key={i}><span className="text-tx2">{h.date}</span> {h.text}</li>)}</ul>}
      </Card>
    </div>
  )
}
