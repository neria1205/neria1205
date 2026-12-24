import { CoachTip } from './CoachTip'
import { AgBadge } from './Realism4'
import { useMemo, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Mic2, Hourglass, Handshake } from 'lucide-react'
import { go } from '../utils/useRoute'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Empty, Modal } from './ui'
import { VoteOverlay } from './Hemicycle'
import { AideButton, BillTools, CommitteeBadge, LawBook } from './Phase75'
import { viewOfEntry, viewOfTally } from './voteView'
import { playerOnCommittee } from '../engine/law61'
import { MinisterialPanel } from './Realism1'
import { CommitteeSheet } from './CommitteeSheet'
import { CM } from '../engine/committee61'
import { openBills, projectVote, TOPIC_LABEL } from '../engine/parliament'
import { evalDraftText, projectDraft, DRAFT } from '../engine/draftbill'
import type { Bill, BillStage, KnessetMember } from '../types'
import { QuotaBadge, CitizenChannels, BillLibrarySheet } from './Legislation2'
import { gnd } from '../utils/gender'
import { billQuota, isSittingMk, joinTag, joinable } from '../engine/knesset61'

/** Phase 66: the legislation sheet. Two tabs, 4-step pipeline, forecast bars, deterministic drafter, monthly plenum votes panel. */
const STEPS = ["קריאה א'", 'ועדה', "קריאה ב'/ג'", 'חוק']
const STEP_OF: Record<BillStage, number> = { proposed: 0, committee: 1, final: 2, passed: 3, failed: 0, withdrawn: 0 }
const LINE = { for: 'בעד', against: 'נגד', abstain: 'הסיעה נמנעת' } as const

function Pipeline({ stage }: { stage: BillStage }) {
  const at = STEP_OF[stage]
  return (
    <ol className="flex items-center gap-1 text-[10px] whitespace-nowrap overflow-hidden" aria-label="שלבי החקיקה" data-testid="pipeline">
      {STEPS.map((l, i) => { const done = i < at || stage === 'passed'; const cur = i === at && stage !== 'passed'
        return <li key={l} className="flex items-center gap-1 min-w-0 flex-1" aria-current={cur ? 'step' : undefined}>
          <span className={`w-4 h-4 rounded-full grid place-items-center text-[9px] font-extrabold shrink-0 ${done ? 'bg-emerald-500 text-slate-950' : cur ? 'bg-accent text-slate-950' : 'bg-white/10 text-tx2'}`}>{done ? '✓' : i + 1}</span>
          <span className={`truncate ${cur ? 'text-tx font-bold' : 'text-tx2'}`}>{l}</span></li> })}
    </ol>)
}

function SplitBar({ f, a }: { f: number; a: number }) {
  return (
    <div className="relative pt-3" dir="ltr" aria-hidden>
      <span className="absolute top-0 text-[9px] font-extrabold text-yellow-300 -translate-x-1/2" style={{ left: `${61 / 120 * 100}%` }}>61</span>
      <div className="relative h-2.5 rounded-full bg-slate-500/50 overflow-hidden">
        <div className="absolute inset-y-0 left-0 bg-emerald-500" style={{ width: `${f / 120 * 100}%` }} /><div className="absolute inset-y-0 right-0 bg-rose-500" style={{ width: `${a / 120 * 100}%` }} />
        <div className="absolute inset-y-0 w-0.5 bg-yellow-300" style={{ left: `${61 / 120 * 100}%` }} /></div>
    </div>)
}

export function LegislationSheet({ onMeet }: { onMeet?: (m: KnessetMember) => void }) {
  const { game: g, apply } = useGame()
  const k = g.career61!; const c = g.career!
  const isMk = g.members.some(m => m.id === c.personId && m.status === 'active'); const sitting = isSittingMk(g); const quota = billQuota(g); const blocked = quota.left === 0; const [lib, setLib] = useState(false)
  const canAct = k.actionsLeft > 0 && !c.legacy
  const [cm, setCm] = useState<string | null>(null)
  const [tab, setTab] = useState<'table' | 'mine' | 'laws'>('table')
  const [vote, setVote] = useState<(ReturnType<typeof viewOfEntry> & { forecast?: boolean }) | null>(null)
  const [dr, setDr] = useState<{ open: boolean; id?: string; name: string; text: string }>({ open: false, name: '', text: '' })
  const open = openBills(g); const mine = g.bills.filter(b => b.author === 'player').slice().reverse()
  const table = open.filter(b => b.author !== 'player')
  const partyName = (id: string | null) => g.parties.find(p => p.id === id)?.hebrewName ?? ''
  const name = (id: string | null) => g.members.find(m => m.id === id)?.fullName ?? ''
  const eff = (b: Bill) => (b.stage === 'passed' || b.stage === 'failed' || b.stage === 'withdrawn' ? null : projectVote(g, b))
  const lineOf = (t: ReturnType<typeof projectVote>) => { const r = t.byParty.find(x => x.partyId === c.partyId); return r ? (r.for >= r.against && r.for >= r.abstain ? 'for' : r.against >= r.abstain ? 'against' : 'abstain') as keyof typeof LINE : null }
  const ev = useMemo(() => evalDraftText(dr.name, dr.text), [dr.name, dr.text])
  const proj = useMemo(() => (dr.open && dr.name.trim().length >= 3 ? projectDraft(g, ev, dr.name) : null), [dr.open, dr.name, ev, g])

  const VOTE_HE = { for: 'בעד', against: 'נגד', abstain: 'נמנע' } as const
  const castVote = (b: Bill, v: 'for' | 'against' | 'abstain') => {
    if (!apply({ type: 'CAREER61_VOTE', billId: b.id, vote: v })) return
    const ng = useGame.getState().game; const nb = ng.bills.find(x => x.id === b.id); if (!nb) return
    const t = projectVote(ng, nb) // forecast with your declared vote already counted
    setVote({ ...viewOfTally(ng, nb, t), mine: v, forecast: true })
  }
  const VOTE_BTNS = [['for', 'בעד', 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300'], ['against', 'נגד', 'border-rose-500/70 bg-rose-500/15 text-rose-300'], ['abstain', 'הימנעות', 'border-slate-400/50 bg-slate-500/15 text-slate-300']] as const
  const voteButtons = (b: Bill, _decl?: 'for' | 'against' | 'abstain') => {
    const cast = k.playerVotes?.[b.id]?.[b.stage]
    return <div className="w-full rounded-xl border border-emerald-500/50 bg-emerald-500/10 text-emerald-300 font-bold text-center py-2.5" data-testid="vote-locked">הצבעת: {cast ? VOTE_HE[cast] : ''} ✓</div>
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

  const pillCls = 'min-h-[44px] rounded-xl border text-xs font-bold px-1.5 flex flex-col items-center justify-center gap-0.5 leading-tight disabled:opacity-40'
  const [aideHint, setAideHint] = useState<string | null>(null)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const toolbar = (b: Bill) => (
    <div className="grid gap-1.5" data-testid="bill-tools">
      <div className="grid grid-cols-2 min-[400px]:grid-cols-4 gap-1.5">
        <CoachTip id="filibuster" title="דיון ממושך (פיליבסטר)">האופוזיציה יכולה לעכב הצבעה בהשהיה, והקואליציה צריכה קולות להפסקת הדיון. קיזוז והצבעה שמית עוזרים לשמור על הרוב.</CoachTip>
        <button type="button" className={`${pillCls} border-line text-tx`} disabled={!canAct || !!k.pairs?.[b.id]} onClick={() => apply({ type: 'LAW61', act: 'pair', billId: b.id })} data-testid="pair"><Handshake size={14} aria-hidden />{k.pairs?.[b.id] ? 'קיזוז ✓' : 'בקשת קיזוז'}</button>
        <button type="button" className={`${pillCls} border-line text-tx`} disabled={!canAct || !!k.roll?.[b.id]} onClick={() => apply({ type: 'LAW61', act: 'roll', billId: b.id })} data-testid="rollcall"><Mic2 size={14} aria-hidden />{k.roll?.[b.id] ? 'שמית ✓' : 'הצבעה שמית'}</button>
        <button type="button" className={`${pillCls} border-rose-500/70 text-rose-300`} disabled={!canAct || !!b.filibuster} onClick={() => apply({ type: 'CAREER61_FILIBUSTER', billId: b.id })} data-testid="filibuster"><Hourglass size={14} aria-hidden />פיליבסטר</button>
        <AideButton b={b} pill={`${pillCls} border-line text-tx`} onLocked={() => setAideHint(aideHint === b.id ? null : b.id)} />
      </div>
      {aideHint === b.id && <p className="text-[11px] text-tx2" data-testid="aide-locked">בדיקת לשון דורשת יועץ בצוות. <button type="button" className="text-accent underline min-h-[44px]" onClick={() => go('m-staff')}>שכור יועץ בצוות וסקרים ←</button></p>}
    </div>)
  const card = (b: Bill, own: boolean) => {
    const t = eff(b); const decl = k.votes[b.id]; const rule = evalDraftText(b.title, b.content ?? '').ruleChange
    const ratio = t ? t.for / Math.max(1, t.for + t.against) : 0
    const line = t ? lineOf(t) : null; const plen = !own && (b.stage === 'proposed' || b.stage === 'final')
    const firstActive = (own ? mine : table).find(x => eff(x))?.id === b.id
    const isOpen = expanded[b.id] ?? firstActive
    return (
      <li key={b.id} className="card p-3 grid gap-2.5" data-testid="bill-card" data-open={isOpen}>
        <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-tx2"><CommitteeBadge b={b} /><span>יוזם/ת: {name(b.sponsorId) || 'הממשלה'}{partyName(b.sponsorPartyId) ? ` · ${partyName(b.sponsorPartyId)}` : ''}</span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">{TOPIC_LABEL[b.topic]}</span>{own && <Badge tone="info">שלי</Badge>}{b.x?.deal && <Badge tone="ok" data-testid="deal-badge">הסכם קואליציוני</Badge>}{rule && <Badge tone="warn">{rule}</Badge>}{b.filibuster && <Badge tone="bad">פיליבסטר</Badge>}</div>
        <b className="text-[15px] leading-snug">{b.title}</b>
        <div className="flex items-center gap-2"><span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/40" data-testid="stage-pill">{STEPS[STEP_OF[b.stage]]}</span>{isOpen && <div className="flex-1 min-w-0"><Pipeline stage={b.stage} /></div>}</div>
        {t && <>
          <SplitBar f={t.for} a={t.against} />
          <div className="text-xs text-tx2 num" data-testid="forecast"><b className="text-emerald-300">{t.for} בעד</b> · <b className="text-rose-300">{t.against} נגד</b> · <b>{t.abstain} נמנעו</b></div></>}
        {!t && <Badge tone={b.stage === 'passed' ? 'ok' : 'bad'}>{b.stage === 'passed' ? 'התקבל' : b.stage === 'failed' ? 'נפל' : 'נמשך'}</Badge>}
        <button type="button" className="min-h-[44px] -mb-1 flex items-center justify-center gap-1 text-xs font-bold text-accent border-t border-line/60 pt-1" aria-expanded={isOpen} onClick={() => setExpanded({ ...expanded, [b.id]: !isOpen })} data-testid="bill-toggle">{isOpen ? 'סגור' : plen && isMk ? 'פתח להצבעה' : 'פתח פרטים'}<ChevronDown size={14} strokeWidth={1.75} aria-hidden className={isOpen ? 'rotate-180' : ''} /></button>
        {isOpen && t && <>
          <div className="flex gap-1.5 flex-wrap text-[11px]">{line && <Badge tone={line === 'for' ? 'ok' : line === 'against' ? 'bad' : 'mute'}>קו הסיעה: {LINE[line]}</Badge>}
            <Badge tone={ratio > 0.6 ? 'ok' : ratio < 0.4 ? 'bad' : 'warn'}>בציבור: {ratio > 0.6 ? 'פופולרית' : ratio < 0.4 ? 'לא פופולרית' : 'שנויה במחלוקת'}</Badge></div>
        {t && own && <div className="grid gap-1.5">
          {b.stage === 'committee' ? <><div className="text-xs text-tx2" data-testid="ripe-mini">בשלות בוועדה: <b dir="ltr">{Math.round(b.committee?.ripe ?? 0)} / {CM.needed}</b></div>
            <Btn variant="primary" className="w-full min-h-[48px] font-extrabold" onClick={() => setCm(b.id)} data-testid="open-committee">פתיחת הוועדה</Btn></> : <Btn variant="primary" className="w-full min-h-[48px] font-extrabold" disabled={!canAct} onClick={() => bring(b)} data-testid="bring-vote">להעלות להצבעה (פעולה)</Btn>}
          <Btn className="min-h-[44px]" onClick={() => setDr({ open: true, id: b.id, name: b.title, text: b.content ?? '' })} data-testid="edit-bill">עריכה ושליחה מחדש (חינם)</Btn></div>}
        {t && own && <AideButton b={b} />}
        {t && own && isMk && <BillTools b={b} own={own} />}
        {t && !own && b.stage === 'committee' && (playerOnCommittee(g, b) ? <Btn variant="primary" className="w-full min-h-[48px] font-extrabold" onClick={() => setCm(b.id)} data-testid="open-committee-npc">הוועדה: תמיכה, עיכוב או הסתייגות</Btn> : <p className="text-[11px] text-tx2" data-testid="cm-auto">אינכם חברי הוועדה. ההצעה תתקדם בוועדה בלי התערבותכם.</p>)}
        {t && plen && isMk && (k.playerVotes?.[b.id]?.[b.stage]
          ? voteButtons(b, decl)
          : <div className="grid grid-cols-3 gap-1.5" data-testid="vote-row">{VOTE_BTNS.map(([v, l, cls]) => <button key={v} type="button" aria-pressed={decl === v} className={`min-h-[44px] rounded-xl border font-extrabold text-sm ${cls} ${decl === v ? 'ring-2 ring-white/60' : ''}`} onClick={() => castVote(b, v)}>{l}</button>)}</div>)}
        {t && !own && isMk && joinable(g, b) && <button type="button" className="min-h-[44px] rounded-xl border border-sky-500/50 text-sky-300 text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-40" disabled={!canAct} onClick={() => apply({ type: 'CAREER61_JOIN_BILL', billId: b.id })} data-testid="join-bill">{gnd(joinTag(g, b) === 'cross' ? 'להצטרף כיוזם/ת שותף/ה (חוצה מחנות)' : 'להצטרף כיוזם/ת שותף/ה (במחנה שלך)', k.gender)}</button>}
        {t && !own && (b.x?.joined?.length ?? 0) > 0 && <div className="flex gap-1.5 flex-wrap" data-testid="joined-tags">{b.x!.joined!.map(j => <Badge key={j.id} tone={j.cross ? 'warn' : 'ok'}>{j.name}: {j.cross ? 'חוצה מחנות' : 'במחנה שלך'}</Badge>)}</div>}
        {t && plen && isMk && toolbar(b)}
        {t && isMk && <MinisterialPanel b={b} />}
        {b.x?.ag && <AgBadge b={b} />}
        </>}
      </li>)
  }

  if (!sitting) return (<div className="grid gap-3 pb-36" data-testid="legislation-sheet" data-citizen="true"><CitizenChannels /><LawBook /></div>)
  return (
    <div className="grid gap-3 pb-36" data-testid="legislation-sheet">
      <QuotaBadge />
      <div className="flex gap-1.5" role="tablist" aria-label="הצעות חוק">{([['table', `על השולחן (${table.length})`], ['mine', 'החוקים שלי'], ['laws', 'ספר החוקים']] as const).map(([id, l]) => <Btn key={id} role="tab" aria-selected={tab === id} data-testid={`leg-tab-${id}`} variant={tab === id ? 'primary' : 'default'} className="min-h-[40px] flex-1 whitespace-nowrap px-1 text-[13px]" onClick={() => setTab(id)}>{l}</Btn>)}</div>
      {!isMk && <p className="text-xs text-tx2">רק חבר/ת כנסת מכהן/ת יכול/ה להגיש חוקים ולהצביע.</p>}
      {tab === 'table' && (table.length === 0 ? <Empty>אין כרגע הצעות של אחרים על השולחן.</Empty> : <ul className="grid gap-2">{table.slice(0, 8).map(b => card(b, false))}</ul>)}
      {tab === 'laws' && <LawBook />}
      {tab === 'mine' && <>
        <div className="grid grid-cols-1 gap-2"><Btn variant="primary" className="min-h-[48px]" disabled={!isMk || blocked} onClick={() => setDr({ open: true, name: '', text: '' })} data-testid="draft-open">ניסוח הצעת חוק חדשה (חינם)</Btn>
          <Btn className="min-h-[48px]" disabled={!isMk} onClick={() => setLib(true)} data-testid="library-open">ספריית הצעות חוק מוכנות</Btn>
          {blocked && <p className="text-xs text-amber-300" data-testid="quota-block">מכסת החקיקה החודשית נוצלה: אי אפשר להגיש הצעה פרטית נוספת החודש. הצעות ממשלתיות אינן מוגבלות במכסה.</p>}</div>
        {mine.length === 0 ? <Empty>עוד לא הגשתם הצעות.</Empty> : <ul className="grid gap-2">{mine.slice(0, 6).map(b => card(b, true))}</ul>}</>}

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
      <BillLibrarySheet open={lib} onClose={() => setLib(false)} blocked={blocked} />
      {cm && <CommitteeSheet billId={cm} onClose={() => setCm(null)} onMeet={m => { setCm(null); onMeet?.(m) }} />}
      {vote && <VoteOverlay title={vote.title} tally={vote} passed={vote.passed} mine={vote.mine} declared forecast={vote.forecast} breaks={vote.breaks} paired={vote.paired} roll={vote.roll} breakdown={vote.breakdown} onDone={() => setVote(null)} />}
    </div>)
}
