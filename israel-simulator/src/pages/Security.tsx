import { mayDirect, POWER_NOTE } from '../engine/powers'
import { Lock } from 'lucide-react'
import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { ArchitectMetricEditor } from '../components/ArchitectShell'
import { Bar, Btn, Card, Confirm, Empty, PageTitle, SevBadge, Stat } from '../components/ui'
import { POLICIES, applyPolicy } from '../engine/policy'
import { SecurityPanel } from './Nation'
import { formatDate } from '../utils/misc'

export default function Security() {
  const { game: g, act } = useGame()
  const [pol, setPol] = useState<string | null>(null)
  const i = g.indicators
  const evs = g.events.filter(e => (e.category === 'security' || e.category === 'foreign') && (e.status === 'ongoing' || e.id === g.currentEventId))
  const p = POLICIES.find(x => x.id === pol)
  return (<>
    {g.architect?.active && <div className="mb-4"><ArchitectMetricEditor title="עריכת מדדי ביטחון וחוץ" metrics={([['securityCondition', 'מצב ביטחוני'], ['intlRelations', 'יחסי חוץ'], ['socialCohesion', 'לכידות חברתית'], ['publicTrust', 'אמון ציבורי']] as const).map(([k, l]) => ({ op: 'setIndicator' as const, key: k, label: l, min: 0, max: 100, step: 1, value: Math.round(i[k]) }))} /></div>}
    <PageTitle title="ביטחון וחוץ" sub="מדדי סימולציה בדיוניים" />
    {g.career61 && !g.architect?.active && <p className="text-[11px] text-tx2 mb-2" data-testid="readonly-note"><Lock size={12} strokeWidth={1.75} className="inline-block align-[-2px] me-1" aria-hidden />המדדים לקריאה בלבד. הם זזים רק בעקבות החלטות, חוקים ואירועים. עריכה ישירה של נתונים אפשרית במצב ארכיטקט.</p>}
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4"><Stat label="מצב ביטחוני" value={i.securityCondition} tone={i.securityCondition < 40 ? 'bad' : undefined} /><Stat label="יחסי חוץ" value={i.intlRelations} tone={i.intlRelations < 40 ? 'bad' : undefined} /><Stat label="הוצאות ביטחון (% תוצר)" value={g.economy.defenseSpend} digits={1} /><Stat label="דירוג אשראי" value={g.economy.creditScore} digits={0} /></div>
    <div className="grid lg:grid-cols-2 gap-4">
      <Card title="אירועי ביטחון וחוץ פעילים">{evs.length === 0 ? <Empty>אין אירועים פעילים.</Empty> : <ul className="space-y-2">{evs.map(e => <li key={e.id} className="border border-line rounded-lg p-2 text-sm"><div className="flex justify-between gap-2"><b>{e.title}</b><SevBadge s={e.severity} /></div><div className="text-xs text-tx2">מאז {formatDate(e.date)} · {e.history.at(-1)?.text}</div></li>)}</ul>}</Card>
      <Card title="מדדים נלווים">{([['securityCondition', 'מצב ביטחוני'], ['intlRelations', 'יחסי חוץ'], ['socialCohesion', 'לכידות חברתית'], ['publicTrust', 'אמון הציבור']] as const).map(([k, l]) => <div key={k} className="mb-2 text-sm">{l}<Bar value={i[k]} label={l} tone={i[k] < 40 ? 'bad' : undefined} /></div>)}</Card>
      <div className="lg:col-span-2"><SecurityPanel /></div>
      {!g.career61 && <Card title="מדיניות ביטחון" className="lg:col-span-2">{!mayDirect(g, 'security') && <p className="text-sm text-warn mb-2" data-testid="power-note">{POWER_NOTE.security}</p>}<div className="flex flex-wrap gap-2">{POLICIES.filter(x => x.id.startsWith('defense')).map(x => <Btn key={x.id} disabled={g.phase !== 'simulation' || !mayDirect(g, 'security')} onClick={() => setPol(x.id)}>{x.label}</Btn>)}</div>
        {POLICIES.filter(x => x.id.startsWith('defense')).map(x => <p key={x.id} className="text-xs text-tx2 mt-2"><b>{x.label}:</b> {x.benefits}. עלות: {x.costs}. מחיר פוליטי: {x.politicalCost}.</p>)}</Card>}
    </div>
    <Confirm open={!!p} onNo={() => setPol(null)} onYes={() => { act(s => applyPolicy(s, pol!)); setPol(null) }} yes="יישום" text={p ? `ליישם: ${p.label}?` : ''} />
  </>)
}
