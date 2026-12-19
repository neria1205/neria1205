import { SOC, NETS, followersOf, hotness, canPostOn, siteLock, regionSupport } from '../engine/social'
import { lazy, Suspense } from 'react'
const MediaPage = lazy(() => import('./Media'))
import { REG } from '../engine/regions'
import { PL, listState, leaderParty, mergeCandidates, mergeChance } from '../engine/partylist'
import { DEC, scenarioOf, type DecisionResult } from '../engine/decision'
import { FEED, groupSupport, makeFeed, myPosts } from '../engine/feed'
import { SEGMENTS } from '../engine/electorate'
import { LOB, lobbyMembers, isJoined } from '../engine/lobby'
import { OUT, relOf, canAsk, fit } from '../engine/outside'
import { useEffect, useMemo, useState } from 'react'
import { narrate, type Narrated } from '../narrative'
import { loadNarrativeSettings } from '../narrative/store'
import { isSafe } from '../engine/safety'
import { sanitizePlayerLine, voiceProfile } from '../narrative/guard'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Empty, Modal, PageTitle } from '../components/ui'
import { C61, availableActions61, trustOf, withYou } from '../engine/career61'
import { STAGE_LABEL, stageGoal } from '../engine/career'
import { ReportView } from '../components/Hud61'
import { Bar } from '../components/ui'
import { INTENT_HINT, INTENT_LABEL, openBills } from '../engine/meetings'
import { projectVote, STAGE_LABEL as BILL_STAGE, TOPIC_LABEL } from '../engine/parliament'
import { previewBill } from '../engine/bills61'
import { OUTLETS } from '../data/world'
import type { BillTopic } from '../types'
import type { Intent61, KnessetMember } from '../types'
import { LBar } from '../components/NationActions'
import Advisors from '../components/Advisors'
import { ElectionMilestone, LastElectionCard } from './DirElection'
import { EndingCard, TracksCard } from './Career61End'
import { openChat } from '../ai/selection'
import { go } from '../utils/useRoute'
import { pollPoint } from '../engine/campaign'
import { fmtMoney } from '../utils/money'

export default function Career61({ tab, view }: { tab: 'month' | 'people' | 'news'; view?: 'bills' | 'public' | 'moves' | 'ach' | 'staff' | 'outside' | 'lobby' | 'party' | 'knesset' }) {
  const { game: g, apply, enterArchitect } = useGame()
  const k = g.career61!; const c = g.career!
  const [meetWith, setMeetWith] = useState<KnessetMember | null>(null); const [intent, setIntent] = useState<Intent61>('support'); const [billId, setBillId] = useState(''); const [why, setWhy] = useState(false); const [showRes, setShowRes] = useState(false)
  const [tourOpen, setTourOpen] = useState(false); const [tourTab, setTourTab] = useState<'region' | 'segment' | 'site'>('region'); const [socOpen, setSocOpen] = useState(false); const [socNet, setSocNet] = useState('x'); const [socFmt, setSocFmt] = useState(''); const [socTopic, setSocTopic] = useState('economy'); const [ivOpen, setIvOpen] = useState(false); const [ivOutlet, setIvOutlet] = useState(''); const [ivTone, setIvTone] = useState('calm'); const [feedTab, setFeedTab] = useState<'foryou' | 'mine'>('foryou'); const [newsTab, setNewsTab] = useState<'news' | 'feed' | 'media'>('news')
  const [decOpen, setDecOpen] = useState(false); const [decText, setDecText] = useState(''); const [decRes, setDecRes] = useState<DecisionResult | null>(null); const [decPresets, setDecPresets] = useState(false)
  const [pickTalk, setPickTalk] = useState(false); const [pickParty, setPickParty] = useState(false); const [showRep, setShowRep] = useState(false)
  const [llmOn, setLlmOn] = useState(false); const [say, setSay] = useState(''); const [voice, setVoice] = useState<Narrated | null>(null); const [sayErr, setSayErr] = useState('')
  useEffect(() => { void loadNarrativeSettings().then(x => setLlmOn(x.enabled && !!x.apiKey)) }, [])
  const acts = useMemo(() => availableActions61(g), [g])
  const goal = stageGoal(g)
  const run = (act: string, extra: { partyId?: string; targetId?: string } = {}) => apply({ type: 'CAREER61_ACT', act, ...extra })
  const canAct = k.actionsLeft > 0 && !c.legacy
  const mks = useMemo(() => g.members.filter(m => m.status === 'active' && m.id !== c.personId).map(m => ({ m, t: trustOf(g, m.id), party: g.parties.find(p => p.id === m.currentPartyId) })).sort((a, b) => b.t - a.t || a.m.fullName.localeCompare(b.m.fullName, 'he')), [g, c.personId])
  const [filter, setFilter] = useState<'all' | 'with' | 'mine'>('all')
  const w = withYou(g)
  const [wizard, setWizard] = useState(false); const [openWhy, setOpenWhy] = useState('')
  const [draft, setDraft] = useState<{ topic: BillTopic; title: string; content: string; position: number; cost: number }>({ topic: 'economy', title: '', content: '', position: 30, cost: 0.2 })
  const isMk = g.members.some(m => m.id === c.personId && m.status === 'active')
  const AXIS: Record<BillTopic, string> = { economy: 'שלילי = חברתי · חיובי = שוק חופשי', security: 'שלילי = מתון · חיובי = נוקשה', religion: 'שלילי = חילוני · חיובי = דתי', judiciary: 'שלילי = בית משפט אקטיביסטי · חיובי = מרסן אותו', society: 'שלילי = חברתי · חיובי = שוק חופשי' }
  const prev = previewBill(g, draft)
  const myBills = g.bills.filter(b => b.author === 'player').slice(-4).reverse()
  const open = openBills(g); const shown = [...open.filter(b => b.author === 'player'), ...open.filter(b => b.author !== 'player').slice(0, 4), ...myBills.filter(b => !open.includes(b))]
  const VOTE_HE = { for: 'בעד', against: 'נגד', abstain: 'נמנע' } as const
  const billCard = (b: typeof g.bills[number]) => {
    const isOpen = open.includes(b); const f = isOpen ? projectVote(g, b) : null; const decl = k.votes[b.id]
    return (
      <li key={b.id} className="border border-line rounded-lg p-2.5 grid gap-1.5" data-testid="bill-card">
        <div className="flex items-center gap-1.5 flex-wrap"><b className="text-sm">{b.title}</b>{b.author === 'player' && <Badge tone="info">שלי</Badge>}<Badge tone={b.stage === 'passed' ? 'ok' : b.stage === 'failed' || b.stage === 'withdrawn' ? 'bad' : 'mute'}>{BILL_STAGE[b.stage]}</Badge>
          {b.review && <Badge tone={b.review.status === 'struck' ? 'bad' : b.review.status === 'dismissed' ? 'ok' : 'warn'}>{b.review.status === 'pending' ? 'עתירה לבג"ץ' : b.review.status === 'struck' ? 'בוטל בבג"ץ' : 'בג"ץ דחה עתירה'}</Badge>}</div>
        {f && <div className="text-xs text-tx2" data-testid="forecast">תחזית: <b className="text-tx">{f.for} בעד / {f.against} נגד</b> · {f.for > f.against ? 'עוברת' : `חסרים ${f.against - f.for + 1} קולות`}{b.conflict !== undefined && b.author === 'player' ? ` · סיכון בג"ץ ${Math.round(b.conflict)}` : ''}</div>}
        {b.review && <div><Btn size="sm" onClick={() => setOpenWhy(openWhy === b.id ? '' : b.id)} aria-expanded={openWhy === b.id}>למה בג"ץ?</Btn>
          {openWhy === b.id && <ul className="text-xs grid gap-0.5 mt-1.5">{b.review.factors.map(x => <li key={x.label} className="flex justify-between gap-2"><span>{x.label}</span><b dir="ltr">{x.value}</b></li>)}<li className="flex justify-between border-t border-line pt-1"><span>סיכוי לביטול (%)</span><b dir="ltr">{b.review.probability}</b></li><li className="text-tx2">מגיש/ה: {b.review.petitioner} · הכרעה: {b.review.rulingOn}</li></ul>}</div>}
        {isOpen && <div className="flex gap-1.5 flex-wrap">
          {isMk && (['for', 'against', 'abstain'] as const).map(v => <Btn key={v} size="sm" className="min-h-[44px]" variant={decl === v ? 'primary' : 'default'} aria-pressed={decl === v} onClick={() => apply({ type: 'CAREER61_VOTE', billId: b.id, vote: v })}>{VOTE_HE[v]}</Btn>)}
          <Btn size="sm" className="min-h-[44px]" disabled={!canAct} onClick={() => { setBillId(b.id); setPickTalk(true) }}>גייס קולות</Btn>
          {b.author === 'player' && <Btn size="sm" variant="primary" className="min-h-[44px]" disabled={!canAct} onClick={() => apply({ type: 'CAREER61_BILL_STEP', billId: b.id })}>{b.stage === 'committee' ? 'לקריאה שנייה' : 'העלה להצבעה'} (פעולה)</Btn>}</div>}
      </li>)
  }

  const modals = (<>
      <Modal open={wizard} onClose={() => setWizard(false)} title="כתיבת הצעת חוק" full>
        <div className="grid gap-3 text-sm">
          <label className="grid gap-1 text-xs text-tx2">נושא<select aria-label="נושא" className="input" value={draft.topic} onChange={e => setDraft({ ...draft, topic: e.target.value as BillTopic })}>{(Object.keys(TOPIC_LABEL) as BillTopic[]).map(x => <option key={x} value={x}>{TOPIC_LABEL[x]}</option>)}</select></label>
          <label className="grid gap-1 text-xs text-tx2">כותרת ההצעה<input aria-label="כותרת ההצעה" className="input" value={draft.title} maxLength={80} placeholder="הצעת חוק ל…" onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
          <label className="grid gap-1 text-xs text-tx2">תוכן קצר (אופציונלי)<textarea aria-label="תוכן קצר" className="input" rows={3} maxLength={400} value={draft.content} onChange={e => setDraft({ ...draft, content: e.target.value })} /></label>
          <label className="grid gap-1 text-xs text-tx2">עמדה אידיאולוגית: <b className="text-tx" dir="ltr">{draft.position}</b><input aria-label="עמדה אידיאולוגית" type="range" min={-100} max={100} step={5} value={draft.position} onChange={e => setDraft({ ...draft, position: Number(e.target.value) })} /><span>{AXIS[draft.topic]}</span></label>
          <label className="grid gap-1 text-xs text-tx2">עלות מוערכת (% תוצר): <b className="text-tx" dir="ltr">{draft.cost}</b><input aria-label="עלות מוערכת" type="range" min={0} max={1} step={0.1} value={draft.cost} onChange={e => setDraft({ ...draft, cost: Number(e.target.value) })} /></label>
          <div className="card p-2.5 text-xs" data-testid="wizard-preview"><b>סיכון לעתירה לבג"ץ: {Math.round(prev.conflict.score)}/100</b><ul className="mt-1 grid gap-0.5">{prev.conflict.factors.map(f => <li key={f.label} className="flex justify-between gap-2"><span>{f.label}</span><b dir="ltr">{f.value}</b></li>)}</ul><p className="text-tx2 mt-1">סיכון גבוה = סיכוי גבוה שהחוק יותקף ויבוטל אחרי שיעבור.</p></div>
          <Btn variant="primary" className="min-h-[48px]" disabled={!canAct || draft.title.trim().length < 6} onClick={() => { if (apply({ type: 'CAREER61_BILL', ...draft, content: draft.content || undefined })) { setWizard(false); setDraft({ ...draft, title: '', content: '' }) } }}>הגש הצעה (פעולה אחת)</Btn>
        </div>
      </Modal>
      <Modal open={!!meetWith} onClose={() => setMeetWith(null)} title={meetWith ? `פגישה עם ${meetWith.fullName}` : ''} full>
        {meetWith && (() => {
          const bills = openBills(g); const r = k.lastMeeting && showRes && k.lastMeeting.targetId === meetWith.id ? k.lastMeeting : null
          const needBill = intent !== 'alliance'; const t = trustOf(g, meetWith.id)
          return (<div className="grid gap-3 text-sm">
            <div className="text-xs text-tx2">{g.parties.find(p => p.id === meetWith.currentPartyId)?.hebrewName} · אמון אישי: <b className="text-tx">{t}</b> · נותרו {k.actionsLeft} פעולות</div>
            <div className="grid gap-1.5" role="radiogroup" aria-label="כוונת הפגישה">{(['support', 'alliance', 'commitment', 'pressure'] as Intent61[]).map(i => <button key={i} role="radio" aria-checked={intent === i} onClick={() => { setIntent(i); setShowRes(false) }} className={`card p-2.5 text-start min-h-[52px] ${intent === i ? 'border-accent bg-accent/10' : ''}`}><b>{INTENT_LABEL[i]}</b><span className="block text-[11px] text-tx2">{INTENT_HINT[i]}</span></button>)}</div>
            {needBill && (bills.length === 0 ? <p className="text-xs text-warn">אין הצעות חוק פתוחות. הגישו הצעה בעמוד חקיקה.</p> :
              <label className="grid gap-1 text-xs text-tx2">הצעת החוק<select aria-label="הצעת החוק" className="input" value={billId} onChange={e => setBillId(e.target.value)}><option value="">בחרו…</option>{bills.map(b => { const f = projectVote(g, b); return <option key={b.id} value={b.id}>{b.title} · תחזית {f.for}–{f.against}</option> })}</select></label>)}
            {!r && llmOn && <label className="grid gap-1 text-xs text-tx2">מה אתם אומרים? (אופציונלי, מודל שפה) <textarea aria-label="מה אתם אומרים" className="input" rows={2} maxLength={200} value={say} onChange={e => { setSay(e.target.value); setSayErr('') }} placeholder="המנוע מחליט על התוצאה. המודל רק משמיע את התגובה." />{sayErr && <span className="text-warn">{sayErr}</span>}<span>הטקסט נשלח לספק מודל השפה שהגדרתם. התוצאה כבר נקבעה במנוע ולא תשתנה.</span></label>}
            {!r && <Btn variant="primary" className="min-h-[48px]" disabled={!canAct || (needBill && !billId)} onClick={() => {
              const line = llmOn && say.trim() ? sanitizePlayerLine(say) : null
              if (line && !line.ok) { setSayErr(line.reason); return }
              if (line?.ok && !isSafe(line.text, g)) { setSayErr('הניסוח לא מתאים לכללי המשחק (דמויות אמיתיות). נסחו מחדש או השאירו ריק.'); return }
              if (apply({ type: 'CAREER61_MEET', targetId: meetWith.id, intent, billId: needBill ? billId : undefined })) {
                setShowRes(true); setWhy(false); setVoice(null)
                const m = useGame.getState().game.career61?.lastMeeting
                if (llmOn && m) void narrate('meeting', { npc: m.name, intent: INTENT_LABEL[intent], outcome: { yes: 'הסכים/ה', maybe: 'פתוח/ה', no: 'סירב/ה' }[m.outcome], engineLine: m.line, playerLine: line?.ok ? line.text : undefined, ...voiceProfile(g.parties.find(p => p.id === meetWith.currentPartyId)), realPerson: meetWith.dataSource === 'verified' }, useGame.getState().game).then(v => { const now = useGame.getState().game; if (now.id === g.id && now.currentDate === g.currentDate && now.career61?.lastMeeting === m) setVoice(v) })
              } }}>קיים פגישה (פעולה אחת)</Btn>}
            {r && <div className="card p-3 grid gap-2" data-testid="meeting-result"><div className="flex items-center gap-2"><Badge tone={r.outcome === 'yes' ? 'ok' : r.outcome === 'maybe' ? 'warn' : 'bad'}>{{ yes: 'הסכים/ה', maybe: 'פתוח/ה', no: 'סירב/ה' }[r.outcome]}</Badge><span className="text-xs text-tx2">אמון {r.trustBefore} ← {r.trustAfter}</span></div>
              <p className="font-semibold">{r.line}</p>
              {voice && <p className="text-sm italic text-tx2 border-s-2 border-line ps-2" data-testid="meeting-voice">{voice.text} <Badge tone={voice.source === 'llm' ? 'ok' : 'mute'}>{voice.source === 'llm' ? 'מודל שפה (טקסט בלבד)' : 'תבנית'}</Badge></p>}
              <Btn size="sm" onClick={() => setWhy(v => !v)} aria-expanded={why}>למה זה קרה?</Btn>
              {why && <ul className="grid gap-0.5 text-xs" data-testid="meeting-why">{r.factors.filter(f => f.value !== 0).map(f => <li key={f.label} className="flex justify-between gap-2"><span>{f.label}</span><b className={f.value > 0 ? 'text-ok' : 'text-bad'} dir="ltr">{f.value > 0 ? '+' : ''}{f.value}</b></li>)}<li className="flex justify-between border-t border-line pt-1"><span>סה"כ (נדרש {r.needed})</span><b dir="ltr">{r.total}</b></li></ul>}
              <Btn onClick={() => { setShowRes(false); setSay(''); setVoice(null) }}>עוד פגישה</Btn></div>}
          </div>)
        })()}
      </Modal>
      <Modal open={pickTalk} onClose={() => setPickTalk(false)} title="עם מי להיפגש?" full>
        <ul className="grid gap-1.5">{mks.slice(0, 130).map(({ m, t, party }) => <li key={m.id}><button className="card w-full p-2.5 text-start flex items-center gap-2 min-h-[48px]" onClick={() => { setMeetWith(m); setShowRes(false); setPickTalk(false) }}><span className="flex-1 min-w-0"><b className="text-sm">{m.fullName}</b><span className="block text-[11px] text-tx2">{party?.hebrewName} · אמון {t}</span></span></button></li>)}</ul>
      </Modal>
      <Modal open={pickParty} onClose={() => setPickParty(false)} title="לאיזו מפלגה להצטרף?">
        <ul className="grid gap-1.5">{g.parties.filter(p => p.seats > 0 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats).map(p => <li key={p.id}><button className="card w-full p-2.5 text-start min-h-[48px]" onClick={() => { if (run('joinParty', { partyId: p.id })) setPickParty(false) }}><b>{p.hebrewName}</b> <span className="text-[11px] text-tx2">{p.seats} מנדטים</span></button></li>)}</ul>
      </Modal>
      <Modal open={tourOpen} onClose={() => setTourOpen(false)} title="לאן יוצאים לסיור?" full>
        <div className="grid gap-2" data-testid="tour-sheet">
          <p className="text-xs text-tx2">סיור עולה פעולה אחת. אפשר לבקר באזור, באוכלוסייה או באתר חשוב. ביקור באותו מקום חוזר רק אחרי {SOC.visit.cooldownMonths} חודשים.</p>
          <div className="flex gap-1.5" role="tablist" aria-label="סוג סיור">{([['region', 'אזורים'], ['segment', 'אוכלוסיות'], ['site', 'אתרים']] as const).map(([id, l]) => <Btn key={id} role="tab" aria-selected={tourTab === id} data-testid={`tour-tab-${id}`} variant={tourTab === id ? 'primary' : 'default'} className="min-h-[44px]" onClick={() => setTourTab(id)}>{l}</Btn>)}</div>
          {tourTab === 'segment' && <div className="grid gap-2" data-testid="tour-groups">
            <Btn className="min-h-[48px]" onClick={() => { setTourOpen(false); apply({ type: 'CAREER61_PUBLIC', kind: 'tour' }) }}>סיור כללי (בלי קבוצה)</Btn>
            {SEGMENTS.map(sg => { const gs = groupSupport(g, sg.id); return (
              <button key={sg.id} data-testid={`tour-${sg.id}`} className="card p-3 text-start min-h-[56px]" disabled={!canAct} onClick={() => { setTourOpen(false); apply({ type: 'CAREER61_PUBLIC', kind: 'tour', segmentId: sg.id }) }}>
                <div className="font-bold text-sm">{FEED.emoji[sg.id]} {sg.name}</div>
                <div className="text-xs text-tx2">תמיכה היום: <bdi dir="ltr" className="num">{gs.total}</bdi>{gs.bonus > 0 ? ` (כולל +${gs.bonus} מסיורים)` : ''} · {sg.size}% מהציבור</div>
                <div className="text-[11px] text-tx2">{FEED.topics[sg.id]}</div>
              </button>) })}</div>}
          {tourTab === 'region' && <div className="grid gap-2" data-testid="tour-regions">
            {REG.regions.map(r => { const rs = regionSupport(g, r.id); return (
              <button key={r.id} data-testid={`tour-${r.id}`} className="card p-3 text-start min-h-[56px]" disabled={!canAct} onClick={() => { setTourOpen(false); apply({ type: 'CAREER61_VISIT', kind: 'region', id: r.id }) }}>
                <div className="font-bold text-sm">📍 {r.name}</div>
                <div className="text-xs text-tx2">המפלגה שלך באזור: <bdi dir="ltr" className="num">{rs.party}%</bdi>{rs.bonus > 0 ? ` · תמיכה אישית +${rs.bonus}` : ''}</div>
              </button>) })}</div>}
          {tourTab === 'site' && <div className="grid gap-2" data-testid="tour-sites">
            {Object.entries(SOC.visit.kinds).map(([kind, kl]) => (<div key={kind} className="grid gap-1.5"><div className="text-xs font-bold text-tx2">{kl.icon} {kl.label}</div>
              {SOC.visit.sites.filter(x => x.kind === kind).map(x => { const lock = siteLock(g, x); return (
                <button key={x.id} data-testid={`site-${x.id}`} className="card p-3 text-start min-h-[56px]" disabled={!canAct || !!lock} onClick={() => { setTourOpen(false); apply({ type: 'CAREER61_VISIT', kind: 'site', id: x.id }) }}>
                  <div className="font-bold text-sm">{x.name}</div><div className="text-xs text-tx2">{x.blurb}</div>{lock && <div className="text-[11px] text-warn">🔒 {lock}</div>}
                </button>) })}</div>))}
            <p className="text-[11px] text-tx2">הביקורים הם מודל משחקי. המשחק אינו טוען דבר עובדתי על המקומות האלה.</p></div>}
        </div>
      </Modal>
      <Modal open={socOpen} onClose={() => setSocOpen(false)} title="רשתות חברתיות" full>
        <div className="grid gap-3" data-testid="social-sheet">
          <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="רשת">{NETS.map(id => { const n = SOC.networks[id]; const can = canPostOn(g, id); return (
            <button key={id} role="tab" aria-selected={socNet === id} data-testid={`net-${id}`} className={`card p-2.5 text-start min-h-[56px] ${socNet === id ? 'border-accent' : ''}`} onClick={() => { setSocNet(id); setSocFmt('') }}>
              <div className="font-bold text-sm">{n.icon} {n.label}</div><div className="text-[11px] text-tx2">{followersOf(g, id).toLocaleString('he-IL')} עוקבים{!can.ok && can.why ? ` · ${can.why}` : ''}</div></button>) })}</div>
          {(() => { const n = SOC.networks[socNet]; const can = canPostOn(g, socNet); const fmt = socFmt || Object.keys(n.formats)[0]; return (<>
            <p className="text-xs text-tx2">{n.blurb}</p>
            <div className="text-xs font-bold">פורמט</div>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="פורמט">{Object.entries(n.formats).map(([id, f]) => <Btn key={id} role="radio" aria-checked={fmt === id} data-testid={`fmt-${id}`} variant={fmt === id ? 'primary' : 'default'} className="min-h-[44px]" onClick={() => setSocFmt(id)}>{f.label}</Btn>)}</div>
            <label className="grid gap-1 text-xs text-tx2">נושא<select aria-label="נושא" className="input" value={socTopic} onChange={e => setSocTopic(e.target.value)}>{Object.entries(SOC.topics).map(([id, l]) => <option key={id} value={id}>{l}{hotness(g, id) > 0.5 ? ' 🔥 נושא חם' : ''}</option>)}</select></label>
            <Btn variant="primary" className="min-h-[48px]" data-testid="social-post" disabled={!canAct || !can.ok} onClick={() => { setSocOpen(false); apply({ type: 'CAREER61_SOCIAL', net: socNet, format: fmt, topic: socTopic }) }}>{can.ok ? 'פרסום (פעולה אחת)' : can.why}</Btn></>) })()}
        </div>
      </Modal>
      <Modal open={ivOpen} onClose={() => setIvOpen(false)} title="ראיון בתקשורת" full>
        <div className="grid gap-3" data-testid="interview-sheet">
          <p className="text-xs text-tx2">ערוצים וכלי תקשורת גדולים (בדיוניים). הסגנון קובע כמה תקבלו חשיפה ומה הסיכוי לפליטת פה.</p>
          <div className="grid gap-2" role="radiogroup" aria-label="ערוץ">{OUTLETS.filter(o => o.reach >= SOC.interview.bigReach).map(o => (
            <button key={o.id} role="radio" aria-checked={ivOutlet === o.id} data-testid={`iv-${o.id}`} className={`card p-2.5 text-start min-h-[52px] ${ivOutlet === o.id ? 'border-accent' : ''}`} onClick={() => setIvOutlet(o.id)}><div className="font-bold text-sm">{o.name}</div><div className="text-[11px] text-tx2">{o.medium} · חשיפה {o.reach}</div></button>))}</div>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="סגנון">{Object.entries(SOC.interview.tones).map(([id, t]) => <Btn key={id} role="radio" aria-checked={ivTone === id} data-testid={`tone-${id}`} variant={ivTone === id ? 'primary' : 'default'} className="min-h-[44px]" onClick={() => setIvTone(id)}>{t.label}</Btn>)}</div>
          <Btn variant="primary" className="min-h-[48px]" data-testid="interview-go" disabled={!canAct || !ivOutlet} onClick={() => { setIvOpen(false); apply({ type: 'CAREER61_PUBLIC', kind: 'interview', outletId: ivOutlet, tone: ivTone }) }}>לצאת לראיון (פעולה אחת)</Btn>
        </div>
      </Modal>
      <Modal open={decOpen} onClose={() => { setDecOpen(false); setDecRes(null) }} title={decRes ? 'התוצאה' : scenarioOf(k.decision?.id ?? '')?.title ?? 'אירוע'}>
        {decRes ? (<div className="grid gap-2" data-testid="decision-result"><p className="text-sm">נקרא כסגנון: <b>{DEC.styleLabel[decRes.style]}</b></p><p className="text-xs text-tx2">{decRes.lines.join(' · ')}</p><Btn variant="primary" className="min-h-[48px]" onClick={() => { setDecOpen(false); setDecRes(null) }}>סגירה</Btn></div>) : (
          <div className="grid gap-3" data-testid="decision-modal">
            <p className="text-sm">{scenarioOf(k.decision?.id ?? '')?.text}</p>
            <textarea aria-label="התגובה שלך" className="input min-h-[110px]" maxLength={DEC.maxText} placeholder="מה אתה עושה או אומר? כתוב בחופשיות" value={decText} onChange={e => setDecText(e.target.value)} />
            <div className="text-[11px] text-tx2">אין עלות בפעולה. התגובה נקראת מקומית ומתורגמת לסגנון (תקיף, מפויס, הומור…), והסגנון קובע את התוצאה. אי אפשר לכתוב על אדם אמיתי.</div>
            <div className="grid grid-cols-2 gap-2">
              <Btn variant="primary" className="min-h-[48px]" disabled={decText.trim().length < 2} onClick={() => { const r = apply({ type: 'CAREER61_DECIDE', text: decText }); if (r) { setDecText(''); setDecRes(useGame.getState().game.career61?.decisionLog?.[0] as DecisionResult | undefined ?? null) } }}>שליחה</Btn>
              <Btn className="min-h-[48px]" onClick={() => setDecPresets(v => !v)} aria-expanded={decPresets}>או לבחור תגובה מוכנה</Btn>
            </div>
            {decPresets && <div className="grid gap-2" data-testid="decision-presets">{scenarioOf(k.decision?.id ?? '')?.presets.map(([st, label]) => <Btn key={st} className="min-h-[48px] text-start" onClick={() => { const r = apply({ type: 'CAREER61_DECIDE', presetId: st }); if (r) setDecRes(useGame.getState().game.career61?.decisionLog?.[0] as DecisionResult | undefined ?? null) }}>{label}</Btn>)}</div>}
            <Btn className="min-h-[44px]" onClick={() => setDecOpen(false)}>לא עכשיו</Btn>
          </div>)}
      </Modal>
      <Modal open={showRep} onClose={() => setShowRep(false)} title={`דוח חודש ${k.report?.month}`} full>{k.report && <ReportView r={k.report} />}</Modal>
  </>)

  if (tab === 'news') return (
    <div className="grid gap-3"><PageTitle title="חדשות" sub="כותרות העולם הפוליטי" />
      <div className="flex gap-1.5" role="tablist" aria-label="חדשות או פיד">{([['news', 'חדשות'], ['feed', 'הפיד'], ['media', 'סקרים ותקשורת']] as const).map(([id, l]) => <Btn key={id} role="tab" aria-selected={newsTab === id} data-testid={`news-tab-${id}`} variant={newsTab === id ? 'primary' : 'default'} className="min-h-[44px]" onClick={() => setNewsTab(id)}>{l}</Btn>)}</div>
      {newsTab === 'feed' && (<div className="grid gap-2" data-testid="feed">
        <p className="text-xs text-tx2">הפיד בדיוני: האזרחים כאן מומצאים, והפוסטים הם סאטירה שהמשחק כותב, לא דברים שמישהו אמר.</p>
        <div className="flex gap-1.5" role="tablist" aria-label="סוג הפיד">{([['foryou', 'בשבילך'], ['mine', 'שלי']] as const).map(([id, l]) => <Btn key={id} role="tab" aria-selected={feedTab === id} data-testid={`feed-tab-${id}`} variant={feedTab === id ? 'primary' : 'default'} className="min-h-[44px]" onClick={() => setFeedTab(id)}>{l}</Btn>)}</div>
        {(feedTab === 'foryou' ? makeFeed(g) : myPosts(g)).map(p => (
          <article key={p.id} className="card p-3" data-testid="feed-post"><div className="text-[11px] text-tx2">{p.author}{p.group ? ` · ${FEED.emoji[p.group] ?? ''} ${SEGMENTS.find(x => x.id === p.group)?.name ?? ''}` : ''} · החודש</div><p className="text-sm">{p.text}</p><div className="text-[11px] text-tx2 flex gap-4 mt-1"><span>♡ {p.likes}</span><span>🔁 {p.reposts}</span><span>💬 {p.replies}</span></div></article>))}
        {feedTab === 'mine' && myPosts(g).length === 0 && <Empty>עוד לא פרסמת. הפוסט של החודש (פעולה חינמית) מופיע כאן.</Empty>}
      </div>)}
      {newsTab === 'media' && <Suspense fallback={<div className="py-10 text-center text-tx2">טוען…</div>}><MediaPage /></Suspense>}
      {newsTab === 'news' && g.news.length === 0 && <Card><Empty>אין עדיין כותרות. סיימו חודש.</Empty></Card>}
      {newsTab === 'news' && g.news.slice(0, 25).map(n => <article key={n.id} className="card p-3"><div className="text-[11px] text-tx2">{n.outlet} · {n.date}</div><h3 className="font-bold text-sm">{n.headline}</h3><p className="text-xs text-tx2">{n.summary}</p></article>)}
    </div>)

  if (tab === 'people') return (
    <div className="grid gap-3"><PageTitle title="אנשים" sub={`ח"כים איתך: ${w.count} / 61 · חסרים ${w.missing}`} right={<Btn size="sm" className="min-h-[44px]" onClick={() => go('chat')}>שיחות</Btn>} />
      <div className="flex gap-1.5 flex-wrap" role="group" aria-label="סינון">
        {([['all', 'כולם'], ['with', 'איתי'], ['mine', 'המפלגה שלי']] as const).map(([id, l]) => <Btn key={id} size="sm" variant={filter === id ? 'primary' : 'default'} aria-pressed={filter === id} onClick={() => setFilter(id)}>{l}</Btn>)}
      </div>
      <ul className="grid gap-1.5">
        {mks.filter(x => filter === 'all' || (filter === 'with' ? x.t >= C61.withYouThreshold : x.m.currentPartyId === c.partyId)).slice(0, 130).map(({ m, t, party }) => (
          <li key={m.id} className="card p-2.5 flex items-center gap-2">
            <div className="min-w-0 flex-1"><div className="font-semibold text-sm truncate">{m.fullName}</div><div className="text-[11px] text-tx2 truncate">{party?.hebrewName ?? '—'}</div><Bar value={t} label={`אמון ${m.fullName}`} showNum={false} semantic /></div>
            <Badge tone={t >= C61.withYouThreshold ? 'ok' : 'mute'}>{t >= C61.withYouThreshold ? 'איתך' : `אמון ${t}`}</Badge>
            <Btn size="sm" className="min-h-[44px]" disabled={!canAct} onClick={() => { setMeetWith(m); setShowRes(false) }} aria-label={`פגישה עם ${m.fullName}`}>פגישה</Btn>
            <Btn size="sm" className="min-h-[44px]" onClick={() => openChat(m.id)} aria-label={`שיחה עם ${m.fullName}`}>שיחה</Btn>
          </li>))}
      </ul>{modals}</div>)

  const careerActs = acts.filter(a => a.kind === 'career')
  const GOAL = (
      <Card title="המטרה הקרובה"><p className="text-sm text-tx2 mb-2">{goal.text}</p>{goal.bars.map(b => <LBar key={b.label} value={b.value} max={b.max} label={b.label} />)}
        {k.report && <Btn size="sm" className="mt-2" onClick={() => setShowRep(true)}>הדוח החודשי האחרון</Btn>}</Card>
  )
  const ACTIONS = (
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
  )
  const BILLS = (
      <Card title="חוקים והצבעות" actions={<Btn size="sm" variant="primary" className="min-h-[44px]" disabled={!canAct || !isMk} onClick={() => setWizard(true)}>כתיבת הצעת חוק</Btn>}>
        {!isMk && <p className="text-xs text-tx2 mb-2">רק חבר/ת כנסת מכהן/ת יכול/ה להגיש חוקים ולהצביע.</p>}
        {shown.length === 0 ? <Empty>אין הצעות פתוחות.</Empty> : <ul className="grid gap-2">{shown.map(billCard)}</ul>}
        <p className="text-[11px] text-tx2 mt-2">הצבעה במליאה חינמית. בלי הצבעה מצביעים לפי קו הסיעה. הצבעה נגד הקו פוגעת בקרבה ליו"ר.</p>
      </Card>
  )
  const PUB = () => (
    <div className="grid gap-2" data-testid="public-menu">
      <Row icon="🤝" title="פגישה" sub="שיחה עם חבר כנסת, אפשר לסגור עסקאות" tid="pub-meet" onClick={() => go('people')} />
      <Row icon="📲" title="רשתות חברתיות" sub="X, טיקטוק, אינסטגרם ויוטיוב. לכל רשת מנגנון אחר" tid="pub-social" onClick={() => setSocOpen(true)} />
      <Row icon="🎙️" title="ראיון בתקשורת" sub="אחד הערוצים הגדולים, בסגנון שתבחרו" tid="pub-interview" onClick={() => setIvOpen(true)} />
      <Row icon="🚶" title="סיור בשטח" sub="אזורים, אוכלוסיות, בסיסים, נמלים ותעשיות" tid="tour-open" onClick={() => setTourOpen(true)} />
    </div>
  )
  const PLEDGES = (
      <Card title={`הבטחות (${k.pledges.filter(p => p.status === 'open').length} פתוחות)`}>
        {k.pledges.length === 0 && <Empty>אין הבטחות. פגישה מוצלחת יוצרת הבטחה.</Empty>}
        <ul className="grid gap-1.5">{k.pledges.slice(0, 12).map(p => { const who = g.members.find(m => m.id === p.memberId)?.fullName ?? ''; return (
          <li key={p.id} className="border border-line rounded-lg p-2 grid gap-1"><div className="flex items-center gap-2 flex-wrap"><Badge tone={p.dir === 'theirs' ? 'info' : 'warn'}>{p.dir === 'theirs' ? 'הבטיחו לי' : 'הבטחתי'}</Badge><Badge tone={p.status === 'kept' ? 'ok' : p.status === 'broken' ? 'bad' : p.status === 'void' ? 'mute' : 'info'}>{{ open: 'פתוחה', kept: 'קוימה', broken: 'הופרה', void: 'פקעה' }[p.status]}</Badge><span className="text-sm font-semibold">{who}</span></div>
            <div className="text-xs text-tx2">{p.text} · עד {p.dueDate}</div>
            {p.status === 'open' && p.dir === 'mine' && <div className="flex gap-2"><Btn size="sm" variant="primary" className="min-h-[44px]" disabled={!canAct} onClick={() => apply({ type: 'CAREER61_PLEDGE', id: p.id, keep: true })}>קיים (פעולה)</Btn><Btn size="sm" variant="danger" className="min-h-[44px]" onClick={() => apply({ type: 'CAREER61_PLEDGE', id: p.id, keep: false })}>הפר</Btn></div>}</li>) })}</ul>
      </Card>
  )
  const OUTSIDE = (
    <div className="grid gap-2" data-testid="outside-list">
      <p className="text-xs text-tx2">גופים בדיוניים מחוץ לפוליטיקה. פגישה בונה יחסים (פעולה אחת). כשהיחסים טובים אפשר לבקש תמיכה, אבל זה שוחק את היחסים ויש סיכון.</p>
      {OUT.entities.map(e => { const rel = relOf(g, e.id); const ask = canAsk(g, e.id); const met = k.outside?.lastMeet[e.id] === k.month; const f = Math.round(fit(g, e.id) * 100); const gains = Object.keys(OUT.gain[e.kind] ?? {}).map(x => OUT.gainLabel[x]).join(', ')
        return (
          <Card key={e.id} title={e.name} actions={<Badge tone="info">{OUT.kindLabel[e.kind]}</Badge>}>
            <div data-testid={`out-${e.id}`} className="grid gap-2">
              <p className="text-xs text-tx2">{e.blurb}</p>
              <div className="text-xs">יחסים <bdi dir="ltr" className="num">{rel}</bdi> · התאמה למפלגה <bdi dir="ltr" className="num">{f}%</bdi></div>
              <Bar value={rel} label={`יחסים עם ${e.name}`} />
              <div className="grid grid-cols-2 gap-2">
                <Btn className="min-h-[48px]" disabled={!canAct || met} onClick={() => apply({ type: 'CAREER61_OUTSIDE', entityId: e.id, act: 'meet' })}>{met ? 'נפגשתם החודש' : 'פגישה'}</Btn>
                <Btn variant="primary" className="min-h-[48px]" disabled={!canAct || !ask.ok} onClick={() => apply({ type: 'CAREER61_OUTSIDE', entityId: e.id, act: 'ask' })}>בקשת תמיכה</Btn>
              </div>
              <p className="text-[11px] text-tx2">{ask.ok ? `תמיכה מביאה: ${gains}` : ask.why}</p>
            </div>
          </Card>) })}
    </div>
  )
  const [lobbyPick, setLobbyPick] = useState<Record<string, string>>({})
  const isMkNow = g.members.some(m => m.id === c.personId && m.status === 'active')
  const LOBBY = (
    <div className="grid gap-2" data-testid="lobby-list">
      <p className="text-xs text-tx2">שדולה היא קבוצת חברי כנסת מכמה מפלגות סביב נושא. חברי שדולה שהצטרפת אליה נוטים לתמוך בהצעה שלך באותו נושא, גם נגד קו הסיעה. אפשר להיות בעד {LOB.maxJoined} שדולות.</p>
      {!isMkNow && <p className="text-xs text-warn">רק חבר/ת כנסת מכהן/ת מצטרף/ת לשדולה.</p>}
      {LOB.lobbies.map(l => { const joined = isJoined(g, l.id); const mem = lobbyMembers(g, l.id); const parties = new Set(mem.map(id => g.members.find(m => m.id === id)?.currentPartyId)).size
        const pool = g.members.filter(m => m.status === 'active' && m.id !== c.personId && !mem.includes(m.id)).slice(0, 400)
        return (
          <Card key={l.id} title={`${l.icon} ${l.name}`} actions={joined ? <Badge tone="ok">חברים</Badge> : undefined}>
            <div data-testid={`lob-${l.id}`} className="grid gap-2">
              <p className="text-xs text-tx2">{l.blurb}</p>
              <div className="text-xs">{mem.length} חברי כנסת · {parties} מפלגות</div>
              {joined ? (<>
                <label className="grid gap-1 text-xs text-tx2">גיוס חבר/ת כנסת<select aria-label={`גיוס ל${l.name}`} className="input" value={lobbyPick[l.id] ?? ''} onChange={e => setLobbyPick({ ...lobbyPick, [l.id]: e.target.value })}><option value="">בחרו…</option>{pool.map(m => <option key={m.id} value={m.id}>{m.fullName}</option>)}</select></label>
                <div className="grid grid-cols-2 gap-2">
                  <Btn variant="primary" className="min-h-[48px]" disabled={!canAct || !lobbyPick[l.id]} onClick={() => apply({ type: 'CAREER61_LOBBY', lobbyId: l.id, act: 'recruit', memberId: lobbyPick[l.id] })}>גיוס (פעולה)</Btn>
                  <Btn className="min-h-[48px]" onClick={() => apply({ type: 'CAREER61_LOBBY', lobbyId: l.id, act: 'leave' })}>עזיבה</Btn>
                </div></>) : <Btn variant="primary" className="min-h-[48px]" disabled={!canAct || !isMkNow} onClick={() => apply({ type: 'CAREER61_LOBBY', lobbyId: l.id, act: 'join' })}>הצטרפות (פעולה)</Btn>}
            </div>
          </Card>) })}
    </div>
  )
  const leadP = leaderParty(g)
  const PARTY = (
    <div className="grid gap-3" data-testid="party-hub">
      {!leadP && <Card title="הרשימה"><p className="text-sm" data-testid="list-locked">🔒 בניית הרשימה, גיוס כוכבים ואיחוד מפלגות פתוחים ליו"ר מפלגה בלבד. בינתיים אפשר להיאבק על המקום שלך ברשימה בעונת הבחירות.</p></Card>}
      {leadP && (() => { const st = listState(g); const since = st.changedMonth !== undefined ? k.month - st.changedMonth : 99; return (<>
        <Card title="איך נבחרת הרשימה" id="list-method">
          <div className="grid gap-2">
            <p className="text-xs text-tx2">היום: <b>{PL.method.label[st.method]}</b>. {PL.method.blurb[st.method]}</p>
            {(['leader', 'committee'] as const).map(m => <Btn key={m} variant={st.method === m ? 'primary' : 'default'} className="min-h-[48px] text-start" disabled={st.method === m || since < PL.method.cooldownMonths} data-testid={`method-${m}`} onClick={() => apply({ type: 'CAREER61_LIST', act: 'method', method: m })}>{PL.method.label[m]}{st.method === m ? ' (נוכחי)' : ''}</Btn>)}
            {since < PL.method.cooldownMonths && <p className="text-[11px] text-tx2">אפשר לשנות שוב בעוד {PL.method.cooldownMonths - since} חודשים.</p>}
          </div>
        </Card>
        <Card title={`גיוס כוכבים (${st.stars.length}/${PL.star.max})`} id="list-stars">
          <div className="grid gap-2"><p className="text-xs text-tx2">דמויות מוכרות (בדיוניות) שמוסיפות לסקרים. עולות כסף ופוגעות מעט באחדות.</p>
            {PL.stars.map(x => { const on = st.stars.includes(x.id); return (
              <div key={x.id} className="border border-line rounded-lg p-2.5 grid gap-1" data-testid={`star-${x.id}`}>
                <div className="font-bold text-sm">{x.name}</div><p className="text-xs text-tx2">{x.blurb}</p>
                <div className="flex items-center justify-between gap-2 text-xs"><span>{fmtMoney(x.price)} · +{x.pop}% בסקרים</span>
                  <Btn variant="primary" className="min-h-[44px]" disabled={on || !canAct || k.funds < x.price || st.stars.length >= PL.star.max} onClick={() => apply({ type: 'CAREER61_LIST', act: 'star', starId: x.id })}>{on ? 'ברשימה' : 'לצרף לרשימה'}</Btn></div>
              </div>) })}</div>
        </Card>
        <Card title="איחוד מפלגות" id="list-merge">
          <div className="grid gap-2"><p className="text-xs text-tx2">הצעה לרשימה משותפת. מפלגות קטנות (עד {PL.merge.smallSeats} מנדטים) נוטות להסכים. האיחוד סופי ומשנה את המפה.</p>
            {mergeCandidates(g).length === 0 && <Empty>אין כרגע מפלגות קטנות להצעה.</Empty>}
            {mergeCandidates(g).map(o => <Btn key={o.id} className="min-h-[56px] text-start" disabled={!canAct} data-testid={`merge-${o.id}`} onClick={() => apply({ type: 'CAREER61_LIST', act: 'merge', partyId: o.id })}><span className="grid"><b>{o.hebrewName}</b><span className="text-xs text-tx2">{o.seats} מנדטים · סיכוי {Math.round(mergeChance(g, o.id).p)}%</span></span></Btn>)}
            {st.merged.length > 0 && <p className="text-[11px] text-tx2">אוחדו: {st.merged.join(', ')}</p>}
          </div>
        </Card></>) })()}
      <Btn className="min-h-[48px]" onClick={() => go('parties')}>לשכת המפלגה המלאה</Btn>
    </div>
  )
  if (g.phase !== 'simulation' && !c.legacy) return <ElectionMilestone />
  const used = k.actionsMax - k.actionsLeft
  const open2 = openBills(g)
  const Back = () => <Btn size="sm" className="min-h-[44px] self-start" onClick={() => go('month')} data-testid="back-month">‹ החודש שלי</Btn>
  const Row = ({ icon, title, sub, to, onClick, tid }: { icon: string; title: string; sub: string; to?: string; onClick?: () => void; tid?: string }) => (
    <button className="w-full flex items-center gap-3 py-3 border-b border-line text-start min-h-[56px]" data-testid={tid} onClick={() => (onClick ? onClick() : to && go(to))}>
      <span className="text-2xl w-9 text-center" aria-hidden>{icon}</span><span className="flex-1 min-w-0"><span className="block font-bold text-[15px]">{title}</span><span className="block text-xs text-tx2 truncate">{sub}</span></span><span className="text-tx2" aria-hidden>‹</span>
    </button>)
  // live polling: seats projected from current popularity (not the seats won in the last election)
  const liveSeats = pollPoint(g).seats
  const polls = [...g.parties].filter(p => p.kind !== 'faction').map(p => ({ ...p, seats: liveSeats[p.id] ?? 0 })).sort((a, b) => b.seats - a.seats).slice(0, 6)
  const sub = (title: string, body: React.ReactNode) => <div className="grid gap-3"><Back />{k.ending && <EndingCard />}<PageTitle title={title} />{body}{modals}</div>
  if (view === 'bills') return sub('חוק או הצבעה', <>{BILLS}</>)
  if (view === 'public') return sub('אנשים ותקשורת', <>{PUB()}<Btn className="min-h-[48px]" onClick={() => go('people')}>רשימת האנשים והפגישות</Btn><Btn className="min-h-[48px]" onClick={() => go('chat')}>שיחות</Btn></>)
  if (view === 'knesset') return sub('בכנסת', <>
    <h3 className="text-xs font-bold text-tx2 mt-1">אישי (יחיד)</h3>
    <Row icon="📜" title="חוק או הצבעה" sub={open2.length ? `${open2.length} הצעות פתוחות. להעלות הצעה או להצביע.` : 'אין הצעות פתוחות. אפשר להעלות הצעה.'} to="m-bills" tid="task-bills" />
    <Row icon="🤝" title="שדולות" sub="קבוצות חברי כנסת סביב נושא" to="m-lobby" tid="grp-lobby" />
    <h3 className="text-xs font-bold text-tx2 mt-2">מערכת הכנסת</h3>
    <Row icon="🟦" title="קואליציה" sub="הרכב, הסכמים ותפקידי מפלגות" onClick={() => go('coalition')} tid="knesset-coalition" />
    <Row icon="🟥" title="אופוזיציה" sub="מהלכי אופוזיציה והצבעות אי אמון" onClick={() => go('opposition')} tid="knesset-opposition" />
    <Btn className="min-h-[48px]" onClick={() => go('knesset')} data-testid="knesset-page">עמוד הכנסת: מליאה, רשימה, חברים</Btn></>)
  if (view === 'party') return sub('המפלגה', <>{PARTY}</>)
  if (view === 'lobby') return sub('שדולות', <>{LOBBY}</>)
  if (view === 'outside') return sub('בחוץ', <>{OUTSIDE}</>)
  if (view === 'moves') return sub('מהלכים גדולים', <>{ACTIONS}</>)
  if (view === 'ach') return sub('הישגים והבטחות', <><TracksCard />{PLEDGES}</>)
  if (view === 'staff') return sub('צוות וסקרים', <>
    <Advisors />
    <Card title="סקרים (מנדטים)"><ul className="grid gap-1.5" data-testid="polls">{polls.map(p => <li key={p.id} className="flex items-center gap-2 text-sm"><span className="flex-1 truncate">{p.hebrewName}</span><b dir="ltr">{p.seats}</b></li>)}</ul></Card>
    {GOAL}</>)
  return (
    <div className="grid gap-3">
      <PageTitle title="החודש שלי" sub={`${STAGE_LABEL[c.subStage]} · ${c.name}`} right={<Badge tone="info">{k.weekly ? `אתגר ${k.weekly.week} · חודש ${Math.min(k.month + 1, k.weekly.months)}/${k.weekly.months}` : `חודש ${k.month + 1}`}</Badge>} />
      {!!k.directed && <Badge tone="warn">קריירה מבוימת</Badge>}
      {k.ending && <EndingCard />}
      {!k.ending && <LastElectionCard />}
      <section aria-label="משימות החודש" data-testid="month-tasks">
        <div className="flex items-center justify-between"><h2 className="font-extrabold text-lg">משימות החודש</h2><span className="text-sm text-tx2"><bdi dir="ltr">{used} / {k.actionsMax}</bdi></span></div>
      </section>
      {k.decision && !k.ending && <button className="card p-3 text-start min-h-[56px] border-warn/60" data-testid="decision-open" onClick={() => setDecOpen(true)}><div className="text-[11px] text-warn">🔔 אירוע שמחכה להחלטה</div><div className="font-bold text-sm">{scenarioOf(k.decision.id)?.title}</div><div className="text-xs text-tx2">לא עולה פעולה. אם לא תגיב עד סוף החודש, המוניטין יפגע מעט.</div></button>}
      <section aria-label="נושאים" data-testid="month-groups">
        <Row icon="🏛️" title="בכנסת" sub="חוקים, שדולות, קואליציה ואופוזיציה" to="m-knesset" tid="grp-knesset" />
        <Row icon="👥" title="אנשים ותקשורת" sub="פגישות, פוסטים, ראיונות, שיחות" to="m-public" tid="grp-public" />
        <Row icon="🌍" title="בחוץ" sub="עסקים, תקשורת, ארגונים וקהילות" to="m-outside" tid="grp-outside" />
        <Row icon="🚩" title="המפלגה" sub="רשימה, כוכבים, איחוד מפלגות" to="m-party" tid="grp-party" />
        <Row icon="📊" title="צוות וסקרים" sub="יועצים, סקרים, יעדים, דוח חודשי" to="m-staff" tid="grp-staff" />
        <Row icon="♟️" title="מהלכים גדולים" sub="הצטרפות, הקמה, מהלכי קריירה" to="m-moves" tid="grp-moves" />
        <Row icon="🏅" title="הישגים והבטחות" sub="מסלולים, הבטחות, סיפורים" to="m-ach" tid="grp-ach" />
      </section>
      {!k.weekly && <section aria-label="מצב במאי"><Row icon="🎬" title="סטודיו במאי" sub={k.directed ? `שינית את העולם ${k.directed} פעמים. הקריירה מסומנת כמבוימת.` : 'משנים כלכלה, ביטחון, חוץ, פוליטיקה, אירועים וחדשות, וחוזרים למצב שחקן.'} tid="open-studio" onClick={() => { enterArchitect(); go('architect') }} /></section>}
      {!canAct && !c.legacy && <p className="text-xs text-warn">נגמרו הפעולות. לחצו "סיום החודש".</p>}
      {modals}
    </div>
  )
}
