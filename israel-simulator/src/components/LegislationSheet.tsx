import { useMemo, useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Empty, Modal } from './ui'
import { VoteOverlay } from './Hemicycle'
import { AideButton, BillTools, CommitteeBadge, LawBook } from './Phase75'
import { viewOfEntry, viewOfTally } from './voteView'
import { playerOnCommittee } from '../engine/law61'
import { CommitteeSheet } from './CommitteeSheet'
import { CM } from '../engine/committee61'
import { openBills, projectVote, TOPIC_LABEL } from '../engine/parliament'
import { evalDraftText, projectDraft, DRAFT } from '../engine/draftbill'
import type { Bill, BillStage, KnessetMember } from '../types'

/** Phase 66: the legislation sheet. Two tabs, 4-step pipeline, forecast bars, deterministic drafter, monthly plenum votes panel. */
const STEPS = ['קריאה ראשונה', 'ועדה', 'קריאה שנייה ושלישית', 'חוק']
const STEP_OF: Record<BillStage, number> = { proposed: 0, committee: 1, final: 2, passed: 3, failed: 0, withdrawn: 0 }
const LINE = { for: 'בעד', against: 'נגד', abstain: 'הסיעה נמנעת' } as const

function Pipeline({ stage }: { stage: BillStage }) {
  const at = STEP_OF[stage]
  return (
    <ol className="grid grid-cols-4 gap-1" aria-label="שלבי החקיקה" data-testid="pipeline">
      {STEPS.map((l, i) => <li key={l} className="min-w-0" aria-current={i === at ? 'step' : undefined}><div className={`h-1.5 rounded-full ${i < at || stage === 'passed' ? 'bg-emerald-500' : i === at ? 'bg-accent' : 'bg-white/10'}`} /><div className={`text-[10px] leading-tight mt-0.5 ${i === at ? 'text-tx font-bold' : 'text-tx2'}`}>{i + 1} {l}</div></li>)}
    </ol>)
}

function SplitBar({ f, a }: { f: number; a: number }) {
  return (
    <div className="relative h-2.5 rounded-full bg-white/10 overflow-hidden" dir="ltr" aria-hidden>
      <div className="absolute inset-y-0 left-0 bg-emerald-500" style={{ width: `${f / 120 * 100}%` }} /><div className="absolute inset-y-0 right-0 bg-red-500" style={{ width: `${a / 120 * 100}%` }} />
      <div className="absolute inset-y-0 w-0.5 bg-yellow-300" style={{ left: `${61 / 120 * 100}%` }} />
    </div>)
}

export function LegislationSheet({ onMeet }: { onMeet?: (m: KnessetMember) => void }) {
  const { game: g, apply } = useGame()
  const k = g.career61!; const c = g.career!
  const isMk = g.members.some(m => m.id === c.personId && m.status === 'active')
  const canAct = k.actionsLeft > 0 && !c.legacy
  const [cm, setCm] = useState<string | null>(null)
  const [tab, setTab] = useState<'table' | 'mine' | 'laws'>('table')
  const [vote, setVote] = useState<(ReturnType<typeof viewOfEntry> & { forecast?: boolean }) | null>(null)
  const [dr, setDr] = useState<{ open: boolean; id?: string; name: string; text: string }>({ open: false, name: '', text: '' })
  const open = openBills(g); const mine = g.bills.filter(b => b.author === 'player').slice().reverse()
  const table = open.filter(b => b.author !== 'player')
  const myParty = g.parties.find(p => p.id === c.partyId)
  const partyName = (id: string | null) => g.parties.find(p => p.id === id)?.hebrewName ?? ''
  const name = (id: string | null) => g.members.find(m => m.id === id)?.fullName ?? ''
  const eff = (b: Bill) => (b.stage === 'passed' || b.stage === 'failed' || b.stage === 'withdrawn' ? null : projectVote(g, b))
  const lineOf = (t: ReturnType<typeof projectVote>) => { const r = t.byParty.find(x => x.partyId === c.partyId); return r ? (r.for >= r.against && r.for >= r.abstain ? 'for' : r.against >= r.abstain ? 'against' : 'abstain') as keyof typeof LINE : null }
  const ev = useMemo(() => evalDraftText(dr.name, dr.text), [dr.name, dr.text])
  const proj = useMemo(() => (dr.open && dr.name.trim().length >= 3 ? projectDraft(g, ev, dr.name) : null), [dr.open, dr.name, ev, g])

  const castVote = (b: Bill, v: 'for' | 'against' | 'abstain') => {
    if (!apply({ type: 'CAREER61_VOTE', billId: b.id, vote: v })) return
    const ng = useGame.getState().game; const nb = ng.bills.find(x => x.id === b.id); if (!nb) return
    const t = projectVote(ng, nb) // forecast with your declared vote already counted
    setVote({ ...viewOfTally(ng, nb, t), mine: v, forecast: true })
  }
  const VOTE_HE = { for: 'בעד', against: 'נגד', abstain: 'נמנע' } as const
  const voteButtons = (b: Bill, decl?: 'for' | 'against' | 'abstain') => {
    const cast = k.playerVotes?.[b.id]?.[b.stage]
    if (cast) return <div className="w-full rounded-xl border border-emerald-500/50 bg-emerald-500/10 text-emerald-300 font-bold text-center py-2.5" data-testid="vote-locked">הצבעת: {VOTE_HE[cast]} ✓</div>
    return (['for', 'against', 'abstain'] as const).map(v => <Btn key={v} size="sm" className="min-h-[44px] flex-1" variant={decl === v ? 'primary' : 'default'} aria-pressed={decl === v} onClick={() => castVote(b, v)}>{v === 'abstain' ? 'הסיעה נמנעת' : LINE[v]}</Btn>)
  }
  const bring = (b: Bill) => {
    const before = b.votes.length
    if (!apply({ type: 'CAREER61_BILL_STEP', billId: b.id })) return
    const nb = useGame.getState().game.bills.find(x => x.id === b.id); const v = nb?.votes[nb.votes.length - 1]
    if (nb && v && nb.votes.length > before) setVote(viewOfEntry(useGame.getState().game, nb, v))
  }
  const submit = () => {
    const payload = { topic: ev.topic, title: dr.name.trim(), content: dr.text.trim() || undefined, position: ev.position, cost: ev.cost }
    const ok = dr.id ? apply({ type: 'CAREER61_BILL_EDIT', billId: dr.id, ...payload }) : apply({ type: 'CAREER61_BILL', ...payload })
    if (ok) { setDr({ open: false, name: '', text: '' }); setTab('mine') }
  }

  const card = (b: Bill, own: boolean) => {
    const t = eff(b); const decl = k.votes[b.id]; const rule = evalDraftText(b.title, b.content ?? '').ruleChange
    const ratio = t ? t.for / Math.max(1, t.for + t.against) : 0
    const line = t ? lineOf(t) : null
    return (
      <li key={b.id} className="card p-3 grid gap-2" data-testid="bill-card">
        <div className="flex items-center gap-1.5 flex-wrap"><span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">{TOPIC_LABEL[b.topic]}</span>{own && <Badge tone="info">שלי</Badge>}{rule && <Badge tone="warn">{rule}</Badge>}
          {b.filibuster && <Badge tone="bad">פיליבסטר</Badge>}<CommitteeBadge b={b} /></div>
        <b className="text-sm leading-snug">{b.title}</b>
        <Pipeline stage={b.stage} />
        {t && <>
          <div className="flex gap-1.5 flex-wrap text-[11px]">{line && <Badge tone={line === 'for' ? 'ok' : line === 'against' ? 'bad' : 'mute'}>{myParty ? `הסיעה שלך (${myParty.hebrewName}): ` : 'הסיעה: '}{line === 'for' ? 'תומכת' : line === 'against' ? 'מתנגדת' : 'נמנעת'}</Badge>}
            <Badge tone={ratio > 0.6 ? 'ok' : ratio < 0.4 ? 'bad' : 'warn'}>בציבור: {ratio > 0.6 ? 'פופולרית' : ratio < 0.4 ? 'לא פופולרית' : 'שנויה במחלוקת'}</Badge></div>
          <SplitBar f={t.for} a={t.against} />
          <div className="text-xs text-tx2" data-testid="forecast">צפי: <b className="text-emerald-300">{t.for} בעד</b> · <b className="text-red-300">{t.against} נגד</b>{line && <> · קו הסיעה: <b className="text-tx">{LINE[line]}</b></>}</div></>}
        {!t && <Badge tone={b.stage === 'passed' ? 'ok' : 'bad'}>{b.stage === 'passed' ? 'התקבל' : b.stage === 'failed' ? 'נפל' : 'נמשך'}</Badge>}
        {t && own && <div className="grid gap-1.5">
          {b.stage === 'committee' ? <><div className="text-xs text-tx2" data-testid="ripe-mini">בשלות בוועדה: <b dir="ltr">{Math.round(b.committee?.ripe ?? 0)} / {CM.needed}</b></div>
            <Btn variant="primary" className="w-full min-h-[48px] font-extrabold" onClick={() => setCm(b.id)} data-testid="open-committee">פתיחת הוועדה</Btn></> : <Btn variant="primary" className="w-full min-h-[48px] font-extrabold" disabled={!canAct} onClick={() => bring(b)} data-testid="bring-vote">{ 'להעלות להצבעה (פעולה)'}</Btn>}
          <Btn className="min-h-[44px]" onClick={() => setDr({ open: true, id: b.id, name: b.title, text: b.content ?? '' })} data-testid="edit-bill">עריכה ושליחה מחדש (חינם)</Btn></div>}
        {t && <AideButton b={b} />}
        {t && isMk && <BillTools b={b} own={own} />}
        {t && !own && b.stage === 'committee' && (playerOnCommittee(g, b) ? <Btn variant="primary" className="w-full min-h-[48px] font-extrabold" onClick={() => setCm(b.id)} data-testid="open-committee-npc">הוועדה: תמיכה, עיכוב או הסתייגות</Btn> : <p className="text-[11px] text-tx2" data-testid="cm-auto">אינכם חברי הוועדה. ההצעה תתקדם בוועדה לבד, וההצבעה הבאה במליאה.</p>)}
        {t && !own && isMk && (b.stage === 'proposed' || b.stage === 'final') && <div className="flex gap-1.5 flex-wrap">{voteButtons(b, decl)}</div>}
      </li>)
  }

  const plenum = open.filter(b => (b.stage === 'proposed' || b.stage === 'final') && b.author !== 'player')
  return (
    <div className="grid gap-3" data-testid="legislation-sheet">
      <div className="flex gap-1.5" role="tablist" aria-label="הצעות חוק">{([['table', 'על השולחן החודש'], ['mine', 'החוקים שלי'], ['laws', 'ספר החוקים']] as const).map(([id, l]) => <Btn key={id} role="tab" aria-selected={tab === id} data-testid={`leg-tab-${id}`} variant={tab === id ? 'primary' : 'default'} className="min-h-[44px] flex-1" onClick={() => setTab(id)}>{l}</Btn>)}</div>
      {!isMk && <p className="text-xs text-tx2">רק חבר/ת כנסת מכהן/ת יכול/ה להגיש חוקים ולהצביע.</p>}
      {tab === 'table' && (table.length === 0 ? <Empty>אין כרגע הצעות של אחרים על השולחן.</Empty> : <ul className="grid gap-2">{table.slice(0, 8).map(b => card(b, false))}</ul>)}
      {tab === 'laws' && <LawBook />}
      {tab === 'mine' && <>
        <Btn variant="primary" className="min-h-[48px]" disabled={!isMk} onClick={() => setDr({ open: true, name: '', text: '' })} data-testid="draft-open">ניסוח הצעת חוק חדשה (חינם)</Btn>
        {mine.length === 0 ? <Empty>עוד לא הגשתם הצעות.</Empty> : <ul className="grid gap-2">{mine.slice(0, 6).map(b => card(b, true))}</ul>}</>}

      <section className="card p-3 grid gap-2" aria-label="הצבעות במליאה החודש" data-testid="plenum-panel">
        <h3 className="font-extrabold text-sm">הצבעות במליאה החודש</h3>
        {plenum.length === 0 ? <Empty>אין הצבעות במליאה החודש.</Empty> : plenum.slice(0, 6).map(b => { const t = projectVote(g, b); const line = lineOf(t); const decl = k.votes[b.id]; return (
          <div key={b.id} className="border border-line rounded-lg p-2.5 grid gap-1.5" data-testid="plenum-row">
            <b className="text-sm">{b.title}</b><CommitteeBadge b={b} />
            <div className="text-[11px] text-tx2">יוזם/ת: {name(b.sponsorId) || 'הממשלה'}{partyName(b.sponsorPartyId) ? ` · ${partyName(b.sponsorPartyId)}` : ''} · {TOPIC_LABEL[b.topic]}</div>
            <div className="text-xs">בעד <b className="text-emerald-300">{t.for}</b> · נגד <b className="text-red-300">{t.against}</b> · נמנעו <b>{t.abstain}</b>{line && <> · קו הסיעה: <b>{LINE[line]}</b></>}</div>
            {isMk && <div className="flex gap-1.5 flex-wrap">{voteButtons(b, decl)}</div>}
            {isMk && <AideButton b={b} />}{isMk && <BillTools b={b} own={false} />}
            {isMk && b.author !== 'player' && <Btn size="sm" variant="danger" className="min-h-[44px]" disabled={!canAct || !!b.filibuster} onClick={() => apply({ type: 'CAREER61_FILIBUSTER', billId: b.id })} data-testid="filibuster">פיליבסטר (פעולה)</Btn>}
          </div>) })}
        <p className="text-[11px] text-tx2">הצבעה במליאה חינמית ומשפיעה על הקרבה לסיעה. פיליבסטר עולה פעולה ועוצר את ההצעה עד סוף החודש.</p>
      </section>

      <Modal open={dr.open} onClose={() => setDr({ ...dr, open: false })} title={dr.id ? 'עריכת הצעת חוק' : 'ניסוח הצעת חוק'} full>
        <div className="grid gap-3 text-sm" data-testid="drafter">
          <label className="grid gap-1 text-xs text-tx2">שם החוק<input aria-label="שם החוק" className="input" maxLength={80} value={dr.name} placeholder="חוק ה…" onChange={e => setDr({ ...dr, name: e.target.value })} /></label>
          <label className="grid gap-1 text-xs text-tx2">מה החוק עושה?<textarea aria-label="מה החוק עושה" className="input" rows={4} maxLength={400} value={dr.text} placeholder="תארו בכמה משפטים: מס, קצבה, גיוס, בג״ץ…" onChange={e => setDr({ ...dr, text: e.target.value })} /></label>
          <div className="card p-2.5 text-xs grid gap-1" data-testid="draft-eval">
            <div>קטגוריה: <b className="text-tx">{ev.hits ? ev.categoryLabel : 'לא זוהתה (ניטרלית)'}</b> · עמדה <b dir="ltr">{ev.position}</b> · עלות <b dir="ltr">{ev.cost}%</b> מהתוצר</div>
            {ev.ruleChange && <div className="text-amber-300">{ev.ruleChange}</div>}
            <div className="text-tx2">הניתוח דטרמיניסטי לפי מילות מפתח בטקסט ({Object.keys(DRAFT.categories).length} קטגוריות). אותו טקסט תמיד מניב אותה תוצאה.</div>
          </div>
          {proj && <div className="card p-2.5 grid gap-1.5" data-testid="draft-proj">
            <SplitBar f={proj.tally.for} a={proj.tally.against} />
            <div className="text-xs">צפי: <b className="text-emerald-300">{proj.tally.for} בעד</b> · <b className="text-red-300">{proj.tally.against} נגד</b> · סיכון בג"ץ <b dir="ltr">{Math.round(proj.conflict)}</b></div>
            <ul className="grid gap-0.5 text-[11px]">{proj.tally.byParty.slice().sort((a, b) => b.for + b.against - (a.for + a.against)).slice(0, 8).map(r => <li key={r.partyId} className="flex justify-between gap-2"><span className="truncate">{partyName(r.partyId)}</span><b dir="ltr"><span className="text-emerald-300">{r.for}</span> / <span className="text-red-300">{r.against}</span></b></li>)}</ul></div>}
          <Btn variant="primary" className="min-h-[48px] font-extrabold" disabled={dr.name.trim().length < 6} onClick={submit} data-testid="draft-submit">{dr.id ? 'שמירת הנוסח' : 'לנסח את החוק (חינם)'}</Btn>
        </div>
      </Modal>
      {cm && <CommitteeSheet billId={cm} onClose={() => setCm(null)} onMeet={m => { setCm(null); onMeet?.(m) }} />}
      {vote && <VoteOverlay title={vote.title} tally={vote} passed={vote.passed} mine={vote.mine} declared forecast={vote.forecast} breaks={vote.breaks} paired={vote.paired} roll={vote.roll} breakdown={vote.breakdown} onDone={() => setVote(null)} />}
    </div>)
}
