import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Card, Btn, Bar, Empty, PageTitle, Stat } from '../components/ui'
import { advanceWeeks } from '../engine/tickClient'
import { CAREER_ACTIONS, careerConfig } from '../engine/career'

export default function Career() {
  const { game: g, apply, act } = useGame()
  const [busy, setBusy] = useState(false)
  const ff = async (n: number) => { setBusy(true); const r = await advanceWeeks(g, n); setBusy(false); act(() => ({ state: r.state, message: `התקדמו ${r.weeks} שבועות` })) }
  const [name, setName] = useState('')
  const c = g.career
  const inSim = g.phase === 'simulation'
  if (!c) return (
    <div className="space-y-3">
      <PageTitle title="קריירה" sub="שלב 1.1 – פעיל/ה אנונימי/ת" />
      <Card title="התחלת קריירה">
        <p className="text-sm text-tx2 mb-3">מתחילים כפעיל/ה לא מוכר/ת ומטפסים צעד אחר צעד. כל שבוע יש לך נקודות פעולה מוגבלות.</p>
        <input className="inp w-full mb-3" placeholder="שם הדמות שלך" value={name} onChange={e => setName(e.target.value)} />
        <Btn variant="primary" disabled={!name.trim()} onClick={() => apply({ type: 'CAREER_START', name: name.trim() }, 'הקריירה התחילה')}>התחל קריירה</Btn>
      </Card>
    </div>
  )
  const cfg = careerConfig
  return (
    <div className="space-y-3">
      <PageTitle title={`קריירה – ${c.name}`} sub={`שלב ${c.subStage} · שבוע ${c.weeks}`} />
      <div className="grid grid-cols-2 gap-2">
        <Stat label="נקודות פעולה" value={c.apLeft} />
        <Stat label="יושרה" value={c.integrity} />
      </div>
      <Card title="התקדמות">
        <div className="text-sm mb-1">הכרות: {c.recognition} / {cfg.activist.recognitionToAdvance}</div><Bar value={c.recognition} max={cfg.activist.recognitionToAdvance} />
        <div className="text-sm mb-1 mt-3">רשת קשרים: {c.network} / {cfg.activist.networkToAdvance}</div><Bar value={c.network} max={cfg.activist.networkToAdvance} />
        {c.subStage !== '1.1' && <p className="text-sm text-ok mt-2">עברת לשלב {c.subStage}!</p>}
      </Card>
      <Card title="פעולות">
        <div className="grid gap-2">
          {CAREER_ACTIONS.map(a => (
            <Btn key={a.id} disabled={c.apLeft < cfg.actions[a.id].ap} onClick={() => apply({ type: 'CAREER_ACT', act: a.id })}>
              <span className="flex w-full justify-between gap-2"><b>{a.label}</b><span className="text-tx2 text-xs">{cfg.actions[a.id].ap} נק׳ · {a.hint}</span></span>
            </Btn>
          ))}
        </div>
        <Btn variant="primary" className="mt-3 w-full" disabled={!inSim} onClick={() => apply({ type: 'ADVANCE_WEEK' })}>התקדם שבוע</Btn>
        <Btn className="mt-2 w-full" disabled={!inSim || busy} onClick={() => ff(12)}>{busy ? 'מחשב…' : 'התקדם 12 שבועות (ברקע)'}</Btn>
      </Card>
      <Card title="יומן">
        {c.history.length === 0 ? <Empty>עוד לא עשית כלום</Empty> : <ul className="text-sm space-y-1">{c.history.slice(0, 12).map((h, i) => <li key={i}><span className="text-tx2">{h.date}</span> {h.text}</li>)}</ul>}
      </Card>
    </div>
  )
}
