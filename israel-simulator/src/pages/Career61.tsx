import { useMemo, useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Empty, Modal, PageTitle } from '../components/ui'
import { C61, availableActions61, trustOf, withYou } from '../engine/career61'
import { STAGE_LABEL, stageGoal } from '../engine/career'
import { ReportView } from '../components/Hud61'
import { Bar } from '../components/ui'
import { LBar } from '../components/NationActions'

export default function Career61({ tab }: { tab: 'month' | 'people' | 'news' }) {
  const { game: g, apply } = useGame()
  const k = g.career61!; const c = g.career!
  const [pickTalk, setPickTalk] = useState(false); const [pickParty, setPickParty] = useState(false); const [showRep, setShowRep] = useState(false)
  const acts = useMemo(() => availableActions61(g), [g])
  const goal = stageGoal(g)
  const run = (act: string, extra: { partyId?: string; targetId?: string } = {}) => apply({ type: 'CAREER61_ACT', act, ...extra })
  const canAct = k.actionsLeft > 0 && !c.legacy
  const mks = useMemo(() => g.members.filter(m => m.status === 'active' && m.id !== c.personId).map(m => ({ m, t: trustOf(g, m.id), party: g.parties.find(p => p.id === m.currentPartyId) })).sort((a, b) => b.t - a.t || a.m.fullName.localeCompare(b.m.fullName, 'he')), [g, c.personId])
  const [filter, setFilter] = useState<'all' | 'with' | 'mine'>('all')
  const w = withYou(g)

  if (tab === 'news') return (
    <div className="grid gap-3"><PageTitle title="חדשות" sub="כותרות העולם הפוליטי" />
      {g.news.length === 0 && <Card><Empty>אין עדיין כותרות. סיימו חודש.</Empty></Card>}
      {g.news.slice(0, 25).map(n => <article key={n.id} className="card p-3"><div className="text-[11px] text-tx2">{n.outlet} · {n.date}</div><h3 className="font-bold text-sm">{n.headline}</h3><p className="text-xs text-tx2">{n.summary}</p></article>)}
    </div>)

  if (tab === 'people') return (
    <div className="grid gap-3"><PageTitle title="אנשים" sub={`ח"כים איתך: ${w.count} / 61 · חסרים ${w.missing}`} />
      <div className="flex gap-1.5 flex-wrap" role="group" aria-label="סינון">
        {([['all', 'כולם'], ['with', 'איתי'], ['mine', 'המפלגה שלי']] as const).map(([id, l]) => <Btn key={id} size="sm" variant={filter === id ? 'primary' : 'default'} aria-pressed={filter === id} onClick={() => setFilter(id)}>{l}</Btn>)}
      </div>
      <ul className="grid gap-1.5">
        {mks.filter(x => filter === 'all' || (filter === 'with' ? x.t >= C61.withYouThreshold : x.m.currentPartyId === c.partyId)).slice(0, 130).map(({ m, t, party }) => (
          <li key={m.id} className="card p-2.5 flex items-center gap-2">
            <div className="min-w-0 flex-1"><div className="font-semibold text-sm truncate">{m.fullName}</div><div className="text-[11px] text-tx2 truncate">{party?.hebrewName ?? '—'}</div><Bar value={t} label={`אמון ${m.fullName}`} showNum={false} semantic /></div>
            <Badge tone={t >= C61.withYouThreshold ? 'ok' : 'mute'}>{t >= C61.withYouThreshold ? 'איתך' : `אמון ${t}`}</Badge>
            <Btn size="sm" className="min-h-[44px]" disabled={!canAct} onClick={() => run('talk', { targetId: m.id })} aria-label={`שיחה עם ${m.fullName}`}>שיחה</Btn>
          </li>))}
      </ul></div>)

  const careerActs = acts.filter(a => a.kind === 'career')
  return (
    <div className="grid gap-3">
      <PageTitle title="החודש שלי" sub={`${STAGE_LABEL[c.subStage]} · ${c.name}`} right={<Badge tone="info">חודש {k.month + 1}</Badge>} />
      <Card title="המטרה הקרובה"><p className="text-sm text-tx2 mb-2">{goal.text}</p>{goal.bars.map(b => <LBar key={b.label} value={b.value} max={b.max} label={b.label} />)}
        {k.report && <Btn size="sm" className="mt-2" onClick={() => setShowRep(true)}>הדוח החודשי האחרון</Btn>}</Card>
      <Card title={`פעולות (נותרו ${k.actionsLeft} מתוך ${k.actionsMax})`}>
        {c.legacy && <p className="text-sm text-tx2">הקריירה הסתיימה: {c.legacy.text}</p>}
        <div className="grid gap-2">
          {acts.filter(a => a.kind !== 'career').map(a => (
            <Btn key={a.id} variant="primary" className="min-h-[48px] justify-start text-start" disabled={!canAct || !!a.blocked} onClick={() => (a.id === 'talk' ? setPickTalk(true) : run(a.id))}>{a.label}</Btn>))}
          {careerActs.map(a => (
            <div key={a.id}><Btn className="min-h-[48px] w-full justify-start text-start" disabled={!canAct || !!a.blocked} onClick={() => (a.id === 'joinParty' ? setPickParty(true) : run(a.id))}>{a.label}</Btn>
              {a.blocked && <div className="text-[11px] text-tx2 px-1">{a.blocked}</div>}</div>))}
        </div>
        {!canAct && !c.legacy && <p className="text-xs text-warn mt-2">נגמרו הפעולות. לחצו "סיום החודש".</p>}
      </Card>
      <Modal open={pickTalk} onClose={() => setPickTalk(false)} title="עם מי לדבר?" full>
        <ul className="grid gap-1.5">{mks.slice(0, 130).map(({ m, t, party }) => <li key={m.id}><button className="card w-full p-2.5 text-start flex items-center gap-2 min-h-[48px]" onClick={() => { if (run('talk', { targetId: m.id })) setPickTalk(false) }}><span className="flex-1 min-w-0"><b className="text-sm">{m.fullName}</b><span className="block text-[11px] text-tx2">{party?.hebrewName} · אמון {t}</span></span></button></li>)}</ul>
      </Modal>
      <Modal open={pickParty} onClose={() => setPickParty(false)} title="לאיזו מפלגה להצטרף?">
        <ul className="grid gap-1.5">{g.parties.filter(p => p.seats > 0 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats).map(p => <li key={p.id}><button className="card w-full p-2.5 text-start min-h-[48px]" onClick={() => { if (run('joinParty', { partyId: p.id })) setPickParty(false) }}><b>{p.hebrewName}</b> <span className="text-[11px] text-tx2">{p.seats} מנדטים</span></button></li>)}</ul>
      </Modal>
      <Modal open={showRep} onClose={() => setShowRep(false)} title={`דוח חודש ${k.report?.month}`} full>{k.report && <ReportView r={k.report} />}</Modal>
    </div>
  )
}
