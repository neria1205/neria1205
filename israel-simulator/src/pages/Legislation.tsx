import { mayDirect } from '../engine/powers'
import { useEffect, useMemo, useState } from 'react'
import { ArrowUp, Check, ChevronDown, FileText, Settings2, X } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Empty, Modal, PageTitle, Tabs } from '../components/ui'
import { STAGE_LABEL, TEMPLATES, TOPIC_LABEL, advanceBillNow, ensureCommittees, forceBillOutcome, openBills, projectVote, proposeBill, setBillMode, setCommitteeChair, withdrawBill } from '../engine/parliament'
import { Rng } from '../engine/rng'
import type { BillTopic } from '../types'

type Tab = 'bills' | 'committees' | 'history'
export default function Legislation() {
  const { game: g, act } = useGame()
  const [exp, setExp] = useState<Record<string, boolean>>({}); const [tab, setTab] = useState<Tab>('bills'); const [add, setAdd] = useState(false); const [sel, setSel] = useState<string | null>(null); const [chair, setChair] = useState<string | null>(null)
  const [nf, setNf] = useState({ topic: 'economy' as BillTopic, sponsor: '', title: '', tpl: 0, kind: 'private' as 'private' | 'government' })
  useEffect(() => { if (g.committees.length === 0 && g.government.primeMinisterId) act(s => { ensureCommittees(s); return { state: s } }, { silent: true }) }, [g.committees.length, g.government.primeMinisterId, act])
  const open = openBills(g); const closed = g.bills.filter(b => !open.includes(b)).slice().reverse()
  const name = (id: string | null) => g.politicians.find(p => p.id === id)?.name ?? '—'
  const pn = (id: string | null) => g.parties.find(p => p.id === id)?.shortName ?? ''
  const bill = g.bills.find(b => b.id === sel); const tally = useMemo(() => (bill && open.includes(bill) ? projectVote(g, bill) : null), [bill, g, open])
  const run = (fn: (s: typeof g, r: Rng) => void, msg: string) => act(s => { fn(s, new Rng(s)); return { state: s, message: msg } })
  const cm = g.committees.find(c => c.id === chair)
  const chairOptions = g.members.filter(m => m.status === 'active').map(m => ({ id: m.id, label: `${m.fullName} (${pn(m.currentPartyId)})` }))
  const tone = (s: string) => (s === 'passed' ? 'ok' : s === 'failed' ? 'bad' : s === 'withdrawn' ? 'mute' : 'info') as 'ok' | 'bad' | 'mute' | 'info'
  return (<>
    <PageTitle title="חקיקה וועדות" sub="הצעות חוק עוברות קריאה טרומית, ועדה וקריאה שנייה ושלישית. ההצבעות נקבעות לפי עמדות, משמעת קואליציונית ומורדים. אפשר להכריע כל הצבעה בעצמכם." right={<Btn variant="primary" onClick={() => setAdd(true)}>הצעת חוק חדשה</Btn>} />
    <div className="min-w-0 max-w-full"><Tabs tabs={[{ id: 'bills', label: `בדיון (${open.length})` }, { id: 'committees', label: 'ועדות' }, { id: 'history', label: `היסטוריה (${closed.length})` }]} value={tab} onChange={setTab} /></div>
    {tab === 'bills' && (open.length === 0 ? <Card><Empty>אין הצעות חוק בדיון. קדמו בזמן או הגישו הצעה.</Empty></Card> : <ul className="grid md:grid-cols-2 gap-2 min-w-0" data-testid="arch-bills">
      {open.map((b, i) => { const t = projectVote(g, b); const isOpen = exp[b.id] ?? i === 0; const dir = mayDirect(g, 'bills')
        const ab = 'min-h-[44px] rounded-xl border text-xs font-extrabold px-1 flex items-center justify-center gap-1 disabled:opacity-40'
        return <li key={b.id} className="card p-3 grid gap-2 min-w-0 border-s-4 border-s-amber-500" data-testid="arch-bill" data-open={isOpen}>
          <div className="flex items-start gap-2"><FileText size={18} strokeWidth={1.75} className="text-tx2 shrink-0 mt-0.5" aria-hidden /><div className="min-w-0 flex-1"><b className="block text-[15px] leading-snug">{b.title}</b>{b.x?.deal && <Badge tone="ok" data-testid="deal-badge">הסכם קואליציוני</Badge>}<span className="text-[11px] text-tx2">{TOPIC_LABEL[b.topic]} · {name(b.sponsorId)}{pn(b.sponsorPartyId) ? ` (${pn(b.sponsorPartyId)})` : ''}</span></div><Badge tone={tone(b.stage)}>{STAGE_LABEL[b.stage]}</Badge></div>
          <div className="text-xs num flex items-center gap-2"><span className="text-emerald-300 font-bold">{t.for} בעד</span><span className="text-rose-300 font-bold">{t.against} נגד</span><span className="text-tx2">{t.abstain} נמנעו</span><Badge tone={t.passes ? 'ok' : 'bad'}>{t.passes ? 'יעבור' : 'ייפול'}</Badge></div>
          <div className="grid grid-cols-4 gap-1.5" data-testid="arch-bill-actions">
            <button type="button" disabled={!dir} className={`${ab} border-sky-400/60 text-sky-300`} onClick={() => run((s, r) => advanceBillNow(s, b.id, r), 'ההצעה קודמה.')}><ArrowUp size={14} aria-hidden />קדם</button>
            <button type="button" disabled={!dir} className={`${ab} border-emerald-500/60 bg-emerald-500/15 text-emerald-300`} onClick={() => run((s) => forceBillOutcome(s, b.id, true), 'החוק התקבל.')}><Check size={14} aria-hidden />העבר</button>
            <button type="button" disabled={!dir} className={`${ab} border-red-500/60 bg-red-500/15 text-red-300`} onClick={() => run((s) => forceBillOutcome(s, b.id, false), 'ההצעה נדחתה.')}><X size={14} aria-hidden />הפל</button>
            <button type="button" className={`${ab} border-amber-500/60 text-amber-300`} aria-pressed={b.mode === 'player'} onClick={() => run((s) => setBillMode(s, b.id, b.mode === 'auto' ? 'player' : 'auto'), b.mode === 'auto' ? 'ההצבעה בידיכם.' : 'הסימולציה מצביעה.')}><Settings2 size={14} aria-hidden />שליטה</button></div>
          {!dir && <span className="text-[11px] text-tx2" data-testid="power-note">קידום, העברה והפלה בלחיצה – רק במצב ארכיטקט</span>}
          <button type="button" className="min-h-[44px] flex items-center justify-center gap-1 text-xs font-bold text-tx2 border-t border-line/60" aria-expanded={isOpen} onClick={() => setExp({ ...exp, [b.id]: !isOpen })} data-testid="arch-bill-toggle">{isOpen ? 'פחות' : 'פרטים'}<ChevronDown size={14} aria-hidden className={isOpen ? 'rotate-180' : ''} /></button>
          {isOpen && <div className="grid gap-2 text-xs">
            <p className="text-tx2">{b.kind === 'government' ? 'הצעת ממשלה' : 'הצעה פרטית'}{b.filibuster ? ' · פיליבסטר' : ''}{b.mode === 'player' ? ' · ממתין להכרעתכם' : ''}</p>
            <div className="grid grid-cols-2 gap-1.5"><Btn size="sm" className="min-h-[44px]" onClick={() => setSel(b.id)}>פרטים מלאים</Btn><Btn size="sm" className="min-h-[44px]" onClick={() => run((s) => withdrawBill(s, b.id), 'ההצעה נמשכה.')}>משוך</Btn></div></div>}
        </li> })}</ul>)}
    {tab === 'committees' && <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3 min-w-0">
      {g.committees.length === 0 && <Card><Empty>עדיין אין ועדות.</Empty><Btn onClick={() => run(s => ensureCommittees(s), 'הוועדות הוקמו.')}>הקם ועדות</Btn></Card>}
      {g.committees.map(c => { const chp = g.politicians.find(p => p.id === c.chairId)?.partyId ?? null; const co = !!chp && g.government.coalitionPartyIds.includes(chp)
        return <Card key={c.id} title={c.name} actions={<Badge tone={co ? 'info' : 'warn'}>{co ? 'יו"ר קואליציה' : 'יו"ר אופוזיציה'}</Badge>}>
          <div className="text-sm grid gap-1.5"><div>יו"ר: <b>{name(c.chairId)}</b> {pn(chp) && <span className="text-tx2">({pn(chp)})</span>}</div><div className="text-xs text-tx2">{c.memberIds.length} חברים{c.topic ? ` · תחום: ${TOPIC_LABEL[c.topic]}` : ' · פיקוח'} · {g.bills.filter(b => b.committeeId === c.id && b.stage === 'committee').length} הצעות בדיון</div>
            <div>{mayDirect(g, 'committees') ? <Btn size="sm" onClick={() => setChair(c.id)}>החלפת יו"ר</Btn> : <span className="text-[11px] text-tx2" data-testid="power-note">החלפת יו"ר: רק במצב ארכיטקט</span>}</div></div></Card> })}</div>}
    {tab === 'history' && <Card>{closed.length === 0 ? <Empty>אין עדיין.</Empty> : <ul className="text-sm space-y-1.5">{closed.slice(0, 40).map(b => <li key={b.id}><button className="text-start w-full" onClick={() => setSel(b.id)}><Badge tone={tone(b.stage)}>{STAGE_LABEL[b.stage]}</Badge> <b>{b.title}</b> <span className="text-xs text-tx2">· {name(b.sponsorId)}</span></button></li>)}</ul>}</Card>}

    <Modal open={!!bill} onClose={() => setSel(null)} title={bill?.title ?? ''} wide>
      {bill && <div className="grid gap-3 text-sm min-w-0">
        <div className="text-xs text-tx2">{TOPIC_LABEL[bill.topic]} · עלות {bill.cost} · {bill.committeeId ? g.committees.find(c => c.id === bill.committeeId)?.name : 'טרם הועברה לוועדה'}</div>
        {tally && <div><div className="text-xs text-tx2 mb-1">תחזית לפי סיעות</div><div className="flex flex-wrap gap-1.5">{tally.byParty.map(x => <span key={x.partyId} className="text-xs px-2 py-1 rounded-md bg-white/5">{pn(x.partyId)}: <b className="num text-ok">{x.for}</b>/<b className="num text-bad">{x.against}</b></span>)}</div></div>}
        {bill.votes.length > 0 && <div><b>הצבעות:</b><ul className="text-xs text-tx2">{bill.votes.map((v, i) => <li key={i}>{v.stage}: {v.for}–{v.against} ({v.abstain} נמנעו) {v.passed ? '✓' : '✗'}</li>)}</ul></div>}
        <div><b>יומן:</b><ul className="text-xs text-tx2 space-y-0.5 mt-1">{bill.history.map((h, i) => <li key={i}><span className="num">{h.date}</span> – {h.text}</li>)}</ul></div>
      </div>}
    </Modal>
    <Modal open={!!cm} onClose={() => setChair(null)} title={`יו"ר ${cm?.name ?? ''}`}>
      {cm && <div className="grid gap-2"><select aria-label="יו&quot;ר חדש" className="input" defaultValue="" onChange={e => { if (e.target.value) { run(s => setCommitteeChair(s, cm.id, e.target.value), 'היו"ר הוחלף.'); setChair(null) } }}><option value="">בחרו חבר/ת כנסת…</option>{chairOptions.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select>
        <Btn variant="danger" onClick={() => { run(s => setCommitteeChair(s, cm.id, null), 'הוועדה ללא יו"ר.'); setChair(null) }}>הסר יו"ר</Btn></div>}
    </Modal>
    <Modal open={add} onClose={() => setAdd(false)} title="הצעת חוק חדשה">
      <div className="grid gap-3 text-sm">
        <select aria-label="תחום" className="input" value={nf.topic} onChange={e => setNf({ ...nf, topic: e.target.value as BillTopic, tpl: 0 })}>{(Object.keys(TOPIC_LABEL) as BillTopic[]).map(t => <option key={t} value={t}>{TOPIC_LABEL[t]}</option>)}</select>
        <select aria-label="נוסח" className="input" value={nf.tpl} onChange={e => setNf({ ...nf, tpl: +e.target.value })}>{TEMPLATES.filter(t => t.topic === nf.topic).map((t, i) => <option key={t.title} value={i}>{t.title}</option>)}</select>
        <input aria-label="כותרת מותאמת" className="input" placeholder="כותרת מותאמת (אופציונלי)" value={nf.title} onChange={e => setNf({ ...nf, title: e.target.value })} />
        <select aria-label="יוזם" className="input" value={nf.sponsor} onChange={e => setNf({ ...nf, sponsor: e.target.value })}><option value="">יוזם/ת…</option>{g.politicians.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
        <select aria-label="סוג" className="input" value={nf.kind} onChange={e => setNf({ ...nf, kind: e.target.value as 'private' | 'government' })}><option value="private">הצעה פרטית</option><option value="government">הצעת ממשלה</option></select>
        <div className="flex justify-end gap-2"><Btn onClick={() => setAdd(false)}>ביטול</Btn><Btn variant="primary" onClick={() => { if (run(s => { proposeBill(s, { topic: nf.topic, sponsorId: nf.sponsor || null, kind: nf.kind, title: nf.title, template: nf.tpl }) }, 'ההצעה הוגשה.')) { setAdd(false); setNf({ ...nf, title: '' }) } }}>הגש</Btn></div></div>
    </Modal>
  </>)
}
