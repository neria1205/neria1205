import { socialFreeLeft, SOC, NETS, followersOf, hotness, canPostOn, siteLock, regionSupport } from '../engine/social'
import { lazy, Suspense } from 'react'
const MediaPage = lazy(() => import('./Media'))
import { REG } from '../engine/regions'
import { PL, listState, leaderParty, mergeCandidates, mergeChance } from '../engine/partylist'
import { DEC, scenarioOf, previewOf, type DecisionResult } from '../engine/decision'
import { FEED, groupSupport, makeFeed, myPosts } from '../engine/feed'
import { SEGMENTS } from '../engine/electorate'
import { LOB, lobbyMembers, isJoined } from '../engine/lobby'
import { OUT, relOf, canAsk, fit } from '../engine/outside'
import { useEffect, useMemo, useState } from 'react'
import { loadNarrativeSettings } from '../narrative/store'
import { isSafe } from '../engine/safety'
import { sanitizePlayerLine } from '../narrative/guard'
import { Bell, Gavel, ChevronLeft, ChevronRight, Clapperboard, Crown, Flag, Folder, Footprints, Handshake, Heart, Landmark, Lock, Medal, Megaphone, MapPin, MessageCircle, Mic, Repeat2, ScrollText, Smartphone, Swords, Users, BarChart3, Briefcase, type LucideIcon } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Empty, Modal, PageTitle, PillTabs } from '../components/ui'
import { C61, availableActions61, trustOf, withYou } from '../engine/career61'
import { STAGE_LABEL, stageGoal } from '../engine/career'
import { ReportView } from '../components/Hud61'
import { Newspaper } from '../components/Newspaper'
import { CampCard, CrmPanel, FactionChat, PledgesTwoSided, Spotlight } from '../components/Phase67'
import { LegislationSheet } from '../components/LegislationSheet'
import { MeetPicker } from '../components/MeetPicker'
import { netFeed } from '../engine/netfeed'
import { Bar } from '../components/ui'
import { INTENT_HINT, INTENT_LABEL, openBills } from '../engine/meetings'
import { projectVote } from '../engine/parliament'
import { OUTLETS } from '../data/world'
import { ATTITUDE_LABEL, attitudeTo, outletNameFor } from '../engine/media'
import { ORIENTATION_LABEL, REAL_OUTLETS } from '../data/realMedia'
import { ivPick } from '../store/ivPick'
import type { Intent61, KnessetMember } from '../types'
import { LBar } from '../components/NationActions'
import Advisors from '../components/Advisors'
import { FocusCard, Inbox, PulseChips } from '../components/MonthFocus'
import { ElectionMilestone, LastElectionCard } from './DirElection'
import { EndingCard, TracksCard, ProgressCard, AchievementsCard, RetireCard } from './Career61End'
import { go } from '../utils/useRoute'
import { talk } from '../ai/talk'
import { MeetChat } from '../components/MeetChat'
import { getPlayerCabinetRole, pendingDesk } from '../engine/cabinet24'
import { pollPoint } from '../engine/campaign'
import { ChronicleCard, FiscalCard, InstitutionsCard } from '../components/Phase71'
import { fmtMoney } from '../utils/money'
import { FieldPage } from '../components/FieldPage'
import { CareerMoves } from '../components/CareerMoves'
import { PartyHeader, OrgTab } from '../components/PartyOrg'
import { BioCard, PopularityCard, SpeechCard } from '../components/Phase73'

export default function Career61({ tab, view }: { tab: 'month' | 'people' | 'news'; view?: 'field' | 'bills' | 'public' | 'ach' | 'staff' | 'outside' | 'lobby' | 'party' | 'knesset' }) {
  const { game: g, apply, enterArchitect } = useGame()
  const k = g.career61!; const c = g.career!
  const [meetWith, setMeetWith] = useState<KnessetMember | null>(null); const [intent, setIntent] = useState<Intent61>('support'); const [billId, setBillId] = useState(''); const [why, setWhy] = useState(false); const [showRes, setShowRes] = useState(false)
  const [tourOpen, setTourOpen] = useState(false); const [tourTab, setTourTab] = useState<'region' | 'segment' | 'site'>('region'); const [socOpen, setSocOpen] = useState(false); const [socNet, setSocNet] = useState('x'); const [socFmt, setSocFmt] = useState(''); const [socTopic, setSocTopic] = useState('economy'); const [ivOpen, setIvOpen] = useState(false); const [ivOutlet, setIvOutlet] = useState(''); const [ivTone, setIvTone] = useState('calm'); const [feedTab, setFeedTab] = useState<'foryou' | 'mine'>('foryou'); const [newsTab, setNewsTab] = useState<'news' | 'feed' | 'media' | 'chron'>('news')
  const role = getPlayerCabinetRole(g); const exec = role.isPM || role.ministries.length > 0; const deskPend = exec ? pendingDesk(g) : 0
  const seenKey = `role:${g.id}`
  const [seenRole, setSeenRole] = useState<string | null>(() => { try { return localStorage.getItem(seenKey) } catch { return null } })
  const apptOpen = exec && (seenRole ?? k.lastCabinetKey ?? null) !== role.key
  const closeAppt = () => { try { localStorage.setItem(seenKey, role.key) } catch { /* ignore */ } setSeenRole(role.key) }
  useEffect(() => { if (ivPick.id) { setIvOutlet(ivPick.id); setIvOpen(true); ivPick.id = '' } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!exec && seenRole) { try { localStorage.removeItem(seenKey) } catch { /* ignore */ } setSeenRole(null) } }, [exec, seenRole, seenKey])
  const [decOpen, setDecOpen] = useState(false); const [decText, setDecText] = useState(''); const [decRes, setDecRes] = useState<DecisionResult | null>(null); const [decPresets, setDecPresets] = useState(false)
  const [partyTab, setPartyTab] = useState<'org' | 'camp' | 'voice' | 'moves'>('org'); const [pickTalk, setPickTalk] = useState(false); const [pickParty, setPickParty] = useState(false); const [showRep, setShowRep] = useState(false)
  const [llmOn, setLlmOn] = useState(false); const [say, setSay] = useState(''); const [sayErr, setSayErr] = useState('')
  useEffect(() => { void loadNarrativeSettings().then(x => setLlmOn(x.enabled && !!x.apiKey)) }, [])
  const [spotOff, setSpotOff] = useState(false)
  const [, bump] = useState(0)
  useEffect(() => { const f = () => bump(x => x + 1); window.addEventListener('ceremony-done', f); return () => window.removeEventListener('ceremony-done', f) }, [])
  const spotOn = (() => { try { return !spotOff && k.month === 0 && !k.ending && localStorage.getItem(`ceremony:${g.id}`) != null && localStorage.getItem(`spot:${g.id}`) == null } catch { return false } })()
  const acts = useMemo(() => availableActions61(g), [g])
  const goal = stageGoal(g)
  const run = (act: string, extra: { partyId?: string; targetId?: string } = {}) => apply({ type: 'CAREER61_ACT', act, ...extra })
  const canAct = k.actionsLeft > 0 && !c.legacy
  const mks = useMemo(() => g.members.filter(m => m.status === 'active' && m.id !== c.personId).map(m => ({ m, t: trustOf(g, m.id), party: g.parties.find(p => p.id === m.currentPartyId) })).sort((a, b) => b.t - a.t || a.m.fullName.localeCompare(b.m.fullName, 'he')), [g, c.personId])
  const [filter, setFilter] = useState<'all' | 'with' | 'mine'>('all')
  const w = withYou(g)
  const modals = (<>
      <Modal open={!!meetWith} onClose={() => setMeetWith(null)} title={meetWith ? `פגישה עם ${meetWith.fullName}` : ''} full>
        {meetWith && (() => {
          const bills = openBills(g); const r = k.lastMeeting && showRes && k.lastMeeting.targetId === meetWith.id ? k.lastMeeting : null
          const needBill = intent !== 'alliance'; const t = trustOf(g, meetWith.id)
          return (<div className="grid gap-3 text-sm">
            <div className="text-xs text-tx2">{g.parties.find(p => p.id === meetWith.currentPartyId)?.hebrewName} · אמון אישי: <b className="text-tx">{t}</b> · נותרו {k.actionsLeft} פעולות</div>
            <div className="grid gap-1.5" role="radiogroup" aria-label="כוונת הפגישה">{(['support', 'alliance', 'commitment', 'pressure'] as Intent61[]).map(i => <button key={i} role="radio" aria-checked={intent === i} onClick={() => { setIntent(i); setShowRes(false) }} className={`card p-2.5 text-start min-h-[52px] ${intent === i ? 'border-accent bg-accent/10' : ''}`}><b>{INTENT_LABEL[i]}</b><span className="block text-[11px] text-tx2">{INTENT_HINT[i]}</span></button>)}</div>
            {needBill && (bills.length === 0 ? <p className="text-xs text-warn">אין הצעות חוק פתוחות. הגישו הצעה בעמוד חקיקה.</p> :
              <label className="grid gap-1 text-xs text-tx2">הצעת החוק<select aria-label="הצעת החוק" className="input" value={billId} onChange={e => setBillId(e.target.value)}><option value="">בחרו…</option>{bills.map(b => { const f = projectVote(g, b); return <option key={b.id} value={b.id}>{b.title} · תחזית {f.for}–{f.against}</option> })}</select></label>)}
            {!r && <label className="grid gap-1 text-xs text-tx2">מה אתם אומרים בפגישה? (אופציונלי) <textarea aria-label="מה אתם אומרים" data-testid="meet-say" className="input" rows={2} maxLength={200} value={say} onChange={e => { setSay(e.target.value); setSayErr('') }} placeholder="אפשר לדבר חופשי. ח״כ יענה לפי הצרכים, האופי והאידאולוגיה שלו. התוצאה נקבעת במנוע." />{sayErr && <span className="text-warn">{sayErr}</span>}{llmOn && <span>הטקסט נשלח לספק מודל השפה שהגדרתם. התוצאה כבר נקבעה במנוע ולא תשתנה.</span>}</label>}
            {!r && <Btn variant="primary" className="min-h-[48px]" disabled={!canAct || (needBill && !billId)} onClick={() => {
              const line = say.trim() ? sanitizePlayerLine(say) : null
              if (line && !line.ok) { setSayErr(line.reason); return }
              if (line?.ok && !isSafe(line.text, g)) { setSayErr('הניסוח לא מתאים לכללי המשחק (דמויות אמיתיות). נסחו מחדש או השאירו ריק.'); return }
              if (apply({ type: 'CAREER61_MEET', targetId: meetWith.id, intent, billId: needBill ? billId : undefined })) {
                setShowRes(true); setWhy(false)
                const m = useGame.getState().game.career61?.lastMeeting
                if (line?.ok && m) void talk(meetWith.id, line.text, { intent: INTENT_LABEL[intent], outcome: m.outcome }).then(res => { if (!res.ok) setSayErr(res.reason) })
              } }}>קיים פגישה (פעולה אחת)</Btn>}
            {r && <div className="card p-3 grid gap-2" data-testid="meeting-result"><div className="flex items-center gap-2"><Badge tone={r.outcome === 'yes' ? 'ok' : r.outcome === 'maybe' ? 'warn' : 'bad'}>{{ yes: 'הסכים/ה', maybe: 'פתוח/ה', no: 'סירב/ה' }[r.outcome]}</Badge><span className="text-xs text-tx2">אמון {r.trustBefore} ← {r.trustAfter}</span></div>
              <p className="font-semibold">{r.line}</p>
              <MeetChat id={meetWith.id} meeting={{ intent: INTENT_LABEL[intent], outcome: r.outcome }} />
              <Btn size="sm" onClick={() => setWhy(v => !v)} aria-expanded={why}>למה זה קרה?</Btn>
              {why && <ul className="grid gap-0.5 text-xs" data-testid="meeting-why">{r.factors.filter(f => f.value !== 0).map(f => <li key={f.label} className="flex justify-between gap-2"><span>{f.label}</span><b className={f.value > 0 ? 'text-ok' : 'text-bad'} dir="ltr">{f.value > 0 ? '+' : ''}{f.value}</b></li>)}<li className="flex justify-between border-t border-line pt-1"><span>סה"כ (נדרש {r.needed})</span><b dir="ltr">{r.total}</b></li></ul>}
              <Btn onClick={() => { setShowRes(false); setSay('') }}>עוד פגישה</Btn></div>}
          </div>)
        })()}
      </Modal>
      <Modal open={pickTalk} onClose={() => setPickTalk(false)} title="עם מי להיפגש?" full>
        <MeetPicker g={g} rows={mks} onMeet={m => { setMeetWith(m); setShowRes(false); setPickTalk(false) }} />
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
                <div className="font-bold text-sm inline-flex items-center gap-1"><MapPin size={14} strokeWidth={1.75} aria-hidden />{r.name}</div>
                <div className="text-xs text-tx2">המפלגה שלך באזור: <bdi dir="ltr" className="num">{rs.party}%</bdi>{rs.bonus > 0 ? ` · תמיכה אישית +${rs.bonus}` : ''}</div>
              </button>) })}</div>}
          {tourTab === 'site' && <div className="grid gap-2" data-testid="tour-sites">
            {Object.entries(SOC.visit.kinds).map(([kind, kl]) => (<div key={kind} className="grid gap-1.5"><div className="text-xs font-bold text-tx2">{kl.icon} {kl.label}</div>
              {SOC.visit.sites.filter(x => x.kind === kind).map(x => { const lock = siteLock(g, x); return (
                <button key={x.id} data-testid={`site-${x.id}`} className="card p-3 text-start min-h-[56px]" disabled={!canAct || !!lock} onClick={() => { setTourOpen(false); apply({ type: 'CAREER61_VISIT', kind: 'site', id: x.id }) }}>
                  <div className="font-bold text-sm">{x.name}</div><div className="text-xs text-tx2">{x.blurb}</div>{lock && <div className="text-[11px] text-warn inline-flex items-center gap-1"><Lock size={12} strokeWidth={1.75} aria-hidden />{lock}</div>}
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
            <label className="grid gap-1 text-xs text-tx2">נושא<select aria-label="נושא" className="input" value={socTopic} onChange={e => setSocTopic(e.target.value)}>{Object.entries(SOC.topics).map(([id, l]) => <option key={id} value={id}>{l}{hotness(g, id) > 0.5 ? ' · נושא חם' : ''}</option>)}</select></label>
            <Btn variant="primary" className="min-h-[48px]" data-testid="social-post" disabled={(!canAct && !socialFreeLeft(g)) || !can.ok} onClick={() => { setSocOpen(false); apply({ type: 'CAREER61_SOCIAL', net: socNet, format: fmt, topic: socTopic }) }}>{can.ok ? (socialFreeLeft(g) ? 'פרסום (חינם החודש)' : 'פרסום (פעולה אחת)') : can.why}</Btn></>) })()}
        </div>
      </Modal>
      <Modal open={ivOpen} onClose={() => setIvOpen(false)} title="ראיון בתקשורת" full>
        <div className="grid gap-3" data-testid="interview-sheet">
          <p className="text-xs text-tx2">ערוצים וכלי תקשורת גדולים (אמיתיים; כל התוכן במשחק בדיוני). ראיון בערוץ ימין מחזק קהלי ימין, במרכז נותן חשיפה רחבה, בשמאל מחזק קהלי שמאל, ובערוץ לא מזוהה מחזק ממלכתיות. הסגנון קובע כמה תקבלו חשיפה ומה הסיכוי לפליטת פה.</p>
          <div className="grid gap-2" role="radiogroup" aria-label="ערוץ">{OUTLETS.filter(o => o.reach >= SOC.interview.bigReach).map(o => (
            <button key={o.id} role="radio" aria-checked={ivOutlet === o.id} data-testid={`iv-${o.id}`} className={`card p-2.5 text-start min-h-[52px] ${ivOutlet === o.id ? 'border-accent' : ''}`} onClick={() => setIvOutlet(o.id)}><div className="font-bold text-sm">{o.name}</div><div className="text-[11px] text-tx2">{o.medium} · {ORIENTATION_LABEL[o.orientation]} · חשיפה {o.reach} · יחס אליך: {ATTITUDE_LABEL[attitudeTo(g, REAL_OUTLETS.find(x => x.id === o.id)!)]}</div></button>))}</div>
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
            {decPresets && <div className="grid gap-2" data-testid="decision-presets">{scenarioOf(k.decision?.id ?? '')?.presets.map(([st, label]) => <Btn key={st} className="min-h-[48px] text-start" data-testid="preset" onClick={() => { const r = apply({ type: 'CAREER61_DECIDE', presetId: st }); if (r) setDecRes(useGame.getState().game.career61?.decisionLog?.[0] as DecisionResult | undefined ?? null) }}><span className="grid text-start"><span>{label}</span><span className="text-[11px] font-normal opacity-80" data-testid="preset-when">{previewOf(scenarioOf(k.decision?.id ?? '') ?? {}, st)}</span></span></Btn>)}</div>}
            <Btn className="min-h-[44px]" onClick={() => setDecOpen(false)}>לא עכשיו</Btn>
          </div>)}
      </Modal>
      <Modal open={showRep} onClose={() => setShowRep(false)} title={`דוח חודש ${k.report?.month}`} full>{k.report && <ReportView r={k.report} />}</Modal>
  </>)

  if (tab === 'news') return (
    <div className="grid gap-3"><PageTitle title="חדשות" sub="כותרות העולם הפוליטי" />
      <PillTabs tabs={[{ id: 'news', label: 'חדשות' }, { id: 'feed', label: 'הפיד' }, { id: 'media', label: 'סקרים ותקשורת' }, { id: 'chron', label: 'כרוניקה' }] as const} value={newsTab} onChange={setNewsTab} label="חדשות או פיד" testPrefix="news-tab" />
      {newsTab === 'feed' && (<div className="grid gap-2" data-testid="feed">
        <p className="text-xs text-tx2">הפיד בדיוני: האזרחים כאן מומצאים, והפוסטים הם סאטירה שהמשחק כותב, לא דברים שמישהו אמר.</p>
        <div className="flex gap-1.5" role="tablist" aria-label="סוג הפיד">{([['foryou', 'בשבילך'], ['mine', 'שלי']] as const).map(([id, l]) => <Btn key={id} role="tab" aria-selected={feedTab === id} data-testid={`feed-tab-${id}`} variant={feedTab === id ? 'primary' : 'default'} className="min-h-[44px]" onClick={() => setFeedTab(id)}>{l}</Btn>)}</div>
        {(feedTab === 'foryou' ? makeFeed(g) : myPosts(g)).map(p => (
          <article key={p.id} className="card p-3" data-testid="feed-post"><div className="text-[11px] text-tx2">{p.author}{p.group ? ` · ${FEED.emoji[p.group] ?? ''} ${SEGMENTS.find(x => x.id === p.group)?.name ?? ''}` : ''} · החודש</div><p className="text-sm">{p.text}</p><div className="text-[11px] text-tx2 flex gap-4 mt-1"><span className="inline-flex items-center gap-1"><Heart size={12} strokeWidth={1.75} aria-hidden />{p.likes}</span><span className="inline-flex items-center gap-1"><Repeat2 size={12} strokeWidth={1.75} aria-hidden />{p.reposts}</span><span className="inline-flex items-center gap-1"><MessageCircle size={12} strokeWidth={1.75} aria-hidden />{p.replies}</span></div></article>))}
        {feedTab === 'mine' && myPosts(g).length === 0 && <Empty>עוד לא פרסמת. הפוסט של החודש (פעולה חינמית) מופיע כאן.</Empty>}
      </div>)}
      {newsTab === 'chron' && <><FiscalCard /><ChronicleCard /></>}
      {newsTab === 'media' && <Suspense fallback={<div className="py-10 text-center text-tx2">טוען…</div>}><MediaPage /></Suspense>}
      {newsTab === 'news' && <Newspaper g={g} />}
      {newsTab === 'news' && g.news.length === 0 && <Card><Empty>אין עדיין כותרות. סיימו חודש.</Empty></Card>}
      {newsTab === 'news' && g.news.slice(0, 25).map(n => <article key={n.id} className="card p-3"><div className="text-[11px] text-tx2">{outletNameFor(n)} · {n.date}</div><h3 className="font-bold text-sm">{n.headline}</h3><p className="text-xs text-tx2">{n.summary}</p></article>)}
    </div>)

  if (tab === 'people') return (
    <div className="grid gap-3"><Btn size="sm" className="min-h-[44px] self-start" onClick={() => go('m-public')} data-testid="back-public">‹ אנשים ותקשורת</Btn><PageTitle title="אנשים" sub={`ח"כים איתך: ${w.count} / 61 · חסרים ${w.missing}`}  />
      <div className="flex gap-1.5 flex-wrap" role="group" aria-label="סינון">
        {([['all', 'כולם'], ['with', 'איתי'], ['mine', 'המפלגה שלי']] as const).map(([id, l]) => <Btn key={id} size="sm" variant={filter === id ? 'primary' : 'default'} aria-pressed={filter === id} onClick={() => setFilter(id)}>{l}</Btn>)}
      </div>
      <ul className="grid gap-1.5">
        {mks.filter(x => filter === 'all' || (filter === 'with' ? x.t >= C61.withYouThreshold : x.m.currentPartyId === c.partyId)).slice(0, 130).map(({ m, t, party }) => (
          <li key={m.id} className="card p-2.5 flex items-center gap-2">
            <div className="min-w-0 flex-1"><div className="font-semibold text-sm truncate">{m.fullName}</div><div className="text-[11px] text-tx2 truncate">{party?.hebrewName ?? '—'}</div><Bar value={t} label={`אמון ${m.fullName}`} showNum={false} semantic /></div>
            <Badge tone={t >= C61.withYouThreshold ? 'ok' : 'mute'}>{t >= C61.withYouThreshold ? 'איתך' : `אמון ${t}`}</Badge>
            <Btn size="sm" className="min-h-[44px]" disabled={!canAct} onClick={() => { setMeetWith(m); setShowRes(false) }} aria-label={`פגישה עם ${m.fullName}`}>פגישה</Btn>
          </li>))}
      </ul>{modals}</div>)

  const GOAL = (
      <Card title="המטרה הקרובה"><p className="text-sm text-tx2 mb-2">{goal.text}</p>{goal.bars.map(b => <LBar key={b.label} value={b.value} max={b.max} label={b.label} />)}
        {k.report && <Btn size="sm" className="mt-2" onClick={() => setShowRep(true)}>הדוח החודשי האחרון</Btn>}</Card>
  )
  const ACTIONS = <CareerMoves g={g} acts={acts} canAct={canAct} run={id => run(id)} onPickTalk={() => setPickTalk(true)} />
const fmtF = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${n}`)
  const totalFol = NETS.reduce((t, n) => t + followersOf(g, n), 0)
  const costPill = (free?: string) => free ? <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/40" data-testid="pill-free">חינם · {free}</span> : <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40" data-testid="pill-action">פעולה</span>
  const PubRow = ({ icon, title, sub, tid, onClick, pill }: { icon: LucideIcon; title: string; sub: string; tid: string; onClick: () => void; pill: React.ReactNode }) => (
    <button className="w-full flex items-center gap-3 py-3 border-b border-line text-start min-h-[56px]" data-testid={tid} onClick={onClick}><span className="w-9 h-9 rounded-xl grid place-items-center bg-accent/10 border border-accent/25 text-accent shrink-0" aria-hidden>{(() => { const I = icon; return <I size={18} strokeWidth={1.75} /> })()}</span><span className="flex-1 min-w-0"><span className="block font-bold text-[15px]">{title}</span><span className="block text-xs text-tx2 truncate">{sub}</span></span>{pill}</button>)
  const PUB = () => (
    <div className="grid gap-2" data-testid="public-menu">
      <PubRow icon={Handshake} title="פגישה" sub="שיחה עם חבר כנסת, אפשר לסגור עסקאות" tid="pub-meet" onClick={() => setPickTalk(true)} pill={costPill()} />
      <PubRow icon={Smartphone} title="רשתות חברתיות" sub="X, טיקטוק, אינסטגרם ויוטיוב. לכל רשת מנגנון אחר" tid="pub-social" onClick={() => setSocOpen(true)} pill={socialFreeLeft(g) ? costPill(`${fmtF(totalFol)} עוקבים`) : <span className="shrink-0 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/40">פעולה · {fmtF(totalFol)} עוקבים</span>} />
      <PubRow icon={Mic} title="ראיון בתקשורת" sub="אחד הערוצים הגדולים, בסגנון שתבחרו" tid="pub-interview" onClick={() => setIvOpen(true)} pill={costPill()} />
      <PubRow icon={Footprints} title="סיור בשטח" sub="אזורים, אוכלוסיות, בסיסים, נמלים ותעשיות" tid="tour-open" onClick={() => setTourOpen(true)} pill={costPill()} />
      <section aria-label="ברשת" data-testid="net-feed" className="grid gap-2 mt-2">
        <h3 className="font-extrabold text-sm">ברשת</h3>
        <p className="text-[11px] text-tx2">פוסטים בדיוניים וסאטיריים שנוצרים בידי המשחק. המשחק סאטירי ובדיוני. כל מה שהדמויות עושות ואומרות במשחק אינו מייצג את האנשים האמיתיים.</p>
        {netFeed(g, 5).map((p, i) => <article key={p.id} className="card p-3 stagger" style={{ animationDelay: `${i * 90}ms` }} data-testid="net-post"><div className="text-[11px] text-tx2 flex items-center gap-1.5"><span aria-hidden>{p.icon}</span><b className="text-tx">{p.who}</b><span className="truncate">· {p.party} · {p.when}</span></div><p className="text-sm mt-1">{p.text}</p><div className="text-[11px] text-tx2 mt-1"><Heart size={11} className="inline me-1" strokeWidth={1.75} aria-hidden /><bdi dir="ltr">{fmtF(p.likes)}</bdi></div></article>)}
      </section>
    </div>
  )
  const PLEDGES = <PledgesTwoSided />
  const OUTSIDE = (
    <div className="grid gap-2" data-testid="outside-list">
      <CrmPanel />
      <h3 className="font-extrabold text-sm mt-2">גופים וארגונים</h3>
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
      <PartyHeader />
      <PillTabs tabs={[{ id: 'org', label: 'ארגון ומטה' }, { id: 'camp', label: 'מחנה ופריימריז' }, { id: 'voice', label: 'הסברה' }, { id: 'moves', label: 'מהלכים' }] as const} value={partyTab} onChange={setPartyTab} label="אזור מפלגה" testPrefix="ptab" />
      {partyTab === 'org' && <OrgTab />}
      {partyTab === 'camp' && <>
      <CampCard />
      <Card title="פריימריז ופעילים"><div className="grid gap-2 text-sm" data-testid="primaries-info">
        <p>{(() => { const m = listState(g).method; return m === 'committee' ? 'הרשימה במפלגה נקבעת בוועדה מסדרת. כדי להשפיע צריך קשרים עם ההנהגה: פגישות עם יו"ר המפלגה וחברי הוועדה, ושכנוע לעבור לפריימריז.' : m === 'leader' ? 'הרשימה נקבעת על ידי היו"ר. אפשר לצבור כוח במחנה ובין הפעילים כדי להשפיע על המקום שלכם.' : 'הרשימה נקבעת בפריימריז: כל מתפקד/ת משפיע/ה. מפקד מתפקדים, פגישות עם פעילים ונאום בכנס מקדמים את המקום שלכם.' })()}</p>
        <Btn className="min-h-[48px]" data-testid="meet-activists" onClick={() => setPickTalk(true)}>פגישה עם פעילי המפלגה</Btn></div></Card>
      <FactionChat />
      {!leadP && <Card title="הרשימה"><p className="text-sm" data-testid="list-locked"><Lock size={14} className="inline me-1" strokeWidth={1.75} aria-hidden />בניית הרשימה, גיוס כוכבים ואיחוד מפלגות פתוחים ליו"ר מפלגה בלבד. בינתיים אפשר להיאבק על המקום שלך ברשימה בעונת הבחירות.</p></Card>}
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
      </>}
      {partyTab === 'voice' && <>
      <SpeechCard kind="convention" hint="נאום בכנס מפלגה: מחזק קרבה ליו&quot;ר ואת המחנה שלכם. פעם בחודש." />
      <SpeechCard kind="recruit" hint="גיוס מתפקדים חדשים למפלגה. בעונת הפריימריז והבחירות האפקט גדול יותר." />
      <SpeechCard kind="activists" hint="עבודה עם פעילי המפלגה בשטח. בעונת הפריימריז והבחירות האפקט גדול יותר." />
      </>}
      {partyTab === 'moves' && ACTIONS}
      <Btn className="min-h-[48px]" onClick={() => go('parties')}>לשכת המפלגה המלאה</Btn>
    </div>
  )
  if (g.phase !== 'simulation' && !c.legacy) return <ElectionMilestone />
  const open2 = openBills(g)
  const Back = () => <Btn size="sm" className="min-h-[44px] rounded-full shrink-0" onClick={() => go('month')} data-testid="back-month"><ChevronRight size={14} strokeWidth={1.75} aria-hidden />החודש שלי</Btn>
  // live polling: seats projected from current popularity (not the seats won in the last election)
  const liveSeats = pollPoint(g).seats
  const polls = [...g.parties].filter(p => p.kind !== 'faction').map(p => ({ ...p, seats: liveSeats[p.id] ?? 0 })).sort((a, b) => b.seats - a.seats).slice(0, 6)
  const sub = (title: string, body: React.ReactNode, icon?: LucideIcon) => <div className="grid gap-3"><div className="flex items-center justify-between gap-2"><h1 className="text-2xl font-black tracking-tight flex items-center gap-2 min-w-0">{icon && (() => { const I = icon; return <I size={22} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden /> })()}<span className="truncate">{title}</span></h1><Back /></div>{k.ending && <EndingCard />}{body}{modals}</div>
  if (view === 'field') return sub('שטח ופעילות ציבורית', <FieldPage g={g} acts={acts} canAct={canAct} onPickParty={() => setPickParty(true)} />)
  if (view === 'bills') return sub('חוק או הצבעה', <LegislationSheet onMeet={m => { setMeetWith(m); setShowRes(false) }} />)
  if (view === 'public') return sub('אנשים ותקשורת', <>{PUB()}<Btn className="min-h-[48px]" onClick={() => go('people')}>רשימת האנשים והפגישות</Btn></>)
  if (view === 'knesset') return sub('בכנסת', <>
    <h3 className="text-xs font-bold text-tx2 flex items-center gap-1.5"><Gavel size={14} strokeWidth={1.75} aria-hidden />עבודה פרלמנטרית</h3>
    <button className="card focus-card p-3 flex items-center gap-3 text-start min-h-[72px]" data-testid="task-bills" onClick={() => go('m-bills')}>
      <span className="w-10 h-10 rounded-xl grid place-items-center bg-accent/15 border border-accent/40 text-accent shrink-0" aria-hidden><ScrollText size={20} strokeWidth={1.75} /></span>
      <span className="flex-1 min-w-0"><span className="flex items-center gap-2 flex-wrap"><b className="text-[15px]">חוק או הצבעה</b>{open2.length > 0 && <span className="stat-chip bg-sky-400 text-slate-950 font-extrabold">{open2.length} הצעות פתוחות</span>}</span><span className="block text-xs text-tx2">{open2.length ? 'להעלות הצעה או להצביע במליאה' : 'אין הצעות פתוחות. אפשר להעלות הצעה'}</span></span>
      <ChevronLeft size={18} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden /></button>
    <div className="grid grid-cols-2 gap-2.5">
      {([[Folder, 'ועדות', 'דיונים ושכנוע חברי ועדה', 'm-bills', 'grp-committees', 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30'], [Handshake, 'שדולות', 'קבוצות ח"כים סביב נושא', 'm-lobby', 'grp-lobby', 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30']] as const).map(([I, t, d, to, id, tone]) => (
        <button key={id} className="card bento" data-testid={id} onClick={() => go(to)}><span className={`w-9 h-9 rounded-xl grid place-items-center border shrink-0 ${tone}`} aria-hidden><I size={18} strokeWidth={1.75} /></span><span className="min-w-0"><b className="block text-sm">{t}</b><span className="block text-[11px] text-tx2 leading-snug">{d}</span></span></button>))}
    </div>
    <SpeechCard kind="plenum" compact hint="נאום קצר במליאה בנושא שתבחרו: מעלה הכרות והשפעה. פעם בחודש." />
    <h3 className="text-xs font-bold text-tx2">מערכת הכנסת</h3>
    <div className="grid grid-cols-2 gap-2.5">
      <button className="card bento" data-testid="knesset-coalition" onClick={() => go('coalition')}><span className="w-9 h-9 rounded-xl grid place-items-center border shrink-0 text-emerald-300 bg-emerald-500/10 border-emerald-500/30" aria-hidden><Landmark size={18} strokeWidth={1.75} /></span><span className="min-w-0"><b className="block text-sm">קואליציה</b><span className="block text-[11px] text-tx2 leading-snug">הרכב והסכמים</span></span></button>
      <button className="card bento" data-testid="knesset-opposition" onClick={() => go('opposition')}><span className="w-9 h-9 rounded-xl grid place-items-center border shrink-0 text-rose-300 bg-rose-500/10 border-rose-500/30" aria-hidden><Swords size={18} strokeWidth={1.75} /></span><span className="min-w-0"><b className="block text-sm">אופוזיציה</b><span className="block text-[11px] text-tx2 leading-snug">מהלכים ואי-אמון</span></span></button>
    </div>
    <InstitutionsCard />
    <Btn className="min-h-[48px]" onClick={() => go('knesset')} data-testid="knesset-page">עמוד הכנסת: מליאה, רשימה, חברים</Btn></>, Landmark)
  if (view === 'party') return sub('המפלגה', <>{PARTY}</>)
  if (view === 'lobby') return sub('שדולות', <>{LOBBY}</>)
  if (view === 'outside') return sub('בחוץ', <>{OUTSIDE}</>)
  if (view === 'ach') return sub('הישגים ורקע אישי', <><BioCard /><TracksCard /><AchievementsCard />{PLEDGES}<RetireCard canAct={!c.legacy} onRetire={() => apply({ type: 'CAREER61_ACT', act: 'retire' })} /></>)
  if (view === 'staff') return sub('צוות וסקרים', <>
    <Advisors />
    <PopularityCard />
    <Card title="סקרים (מנדטים)"><ul className="grid gap-1.5" data-testid="polls">{polls.map(p => <li key={p.id} className="flex items-center gap-2 text-sm"><span className="flex-1 truncate">{p.hebrewName}</span><b dir="ltr">{p.seats}</b></li>)}</ul></Card>
    {GOAL}</>)
  return (
    <div className="grid gap-3">
      <PageTitle title="החודש שלי" sub={`${exec ? role.roleTitle : STAGE_LABEL[c.subStage]} · ${c.name}`} right={<Badge tone="info">{k.weekly ? `אתגר ${k.weekly.week} · חודש ${Math.min(k.month + 1, k.weekly.months)}/${k.weekly.months}` : `חודש ${k.month + 1}`}</Badge>} />
      {exec && <Badge tone="info"><span className="inline-flex items-center gap-1">{role.isPM ? <Crown size={13} strokeWidth={1.75} aria-hidden /> : <Landmark size={13} strokeWidth={1.75} aria-hidden />}{role.isPM ? 'ראש הממשלה' : (k.gender === 'f' ? 'שרה בממשלה' : 'שר בממשלה')}</span></Badge>}
      {exec && <button className="card p-3 text-start min-h-[64px] border-accent/50 flex items-center gap-3" data-testid="gov-feature" onClick={() => go('government')}><span className="w-10 h-10 rounded-xl grid place-items-center bg-accent/15 border border-accent/40 text-accent shrink-0" aria-hidden><Briefcase size={20} strokeWidth={1.75} /></span><span className="flex-1 min-w-0"><span className="flex items-center gap-1.5 font-extrabold text-[15px]">הממשלה{deskPend > 0 && <i className="w-2 h-2 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)]" aria-hidden />}</span><span className="block text-xs text-tx2">{deskPend ? `${deskPend} החלטות ממתינות בשולחן שלך` : 'השולחן נקי. פעולות המשרד והקבינט'}</span></span><span className="text-tx2" aria-hidden>‹</span></button>}
      <Modal open={apptOpen} onClose={closeAppt} title={`מונית לתפקיד: ${role.isPM ? 'ראשות הממשלה' : role.ministries.map(m => m.name).join(' ו')}`}>
        <p className="text-sm mb-3">{role.roleTitle}. עכשיו אפשר לנהל את השולחן, לקבל החלטות ולהגיש הצעות לישיבת הממשלה.</p>
        <Btn variant="primary" className="min-h-[48px] w-full" data-testid="open-office" onClick={() => { closeAppt(); go('government') }}>פתח את לשכת השר</Btn>
      </Modal>
      {!!k.directed && <Badge tone="warn">קריירה מבוימת</Badge>}
      {k.ending && <EndingCard />}
      {!k.ending && <FocusCard onDecision={() => setDecOpen(true)} />}
      <PulseChips />
      <Inbox />
      {!k.ending && <LastElectionCard />}
      {!k.ending && <ProgressCard />}
      {(() => { const open = k.pledges.filter(p => p.status === 'open'); const mine = open.filter(p => p.dir === 'mine').length; const theirs = open.length - mine; const metN = Object.keys(k.meets).length
        return (open.length > 0 || metN > 0) ? <button className="card p-3 text-start min-h-[56px] flex items-center gap-3" data-testid="my-promises" onClick={() => go('m-ach')}><span className="w-10 h-10 rounded-xl grid place-items-center bg-white/5 border border-line text-tx2 shrink-0" aria-hidden><Handshake size={20} strokeWidth={1.75} /></span><span className="flex-1 min-w-0"><b className="block text-sm">הפגישות וההבטחות שלי</b><span className="block text-xs text-tx2">{open.length ? `${mine} הבטחות שלכם · ${theirs} הבטחות אליכם פתוחות` : 'אין הבטחות פתוחות'} · נפגשתם עם {metN} ח"כים</span></span><span className="text-tx2" aria-hidden>‹</span></button> : null })()}
      {k.decision && !k.ending && <button className="card p-3 text-start min-h-[56px] border-warn/60" data-testid="decision-open" onClick={() => setDecOpen(true)}><div className="text-[11px] text-warn inline-flex items-center gap-1"><Bell size={12} strokeWidth={1.75} aria-hidden />אירוע שמחכה להחלטה</div><div className="font-bold text-sm">{scenarioOf(k.decision.id)?.title}</div><div className="text-xs text-tx2">לא עולה פעולה. אם לא תגיבו עד סוף החודש, המוניטין ייפגע מעט.</div></button>}
      <section aria-label="נושאים" data-testid="month-groups" className="grid grid-cols-2 gap-2.5">
        {([[Landmark, 'בכנסת', 'חוקים, ועדות ונאומים', 'm-knesset', 'grp-knesset', 'text-sky-300 bg-sky-500/10 border-sky-500/30', open2.length ? `${open2.length} הצעות` : ''], [Users, 'אנשים ותקשורת', 'פגישות, תקשורת וסיורים', 'm-public', 'grp-public', 'text-blue-300 bg-blue-500/10 border-blue-500/30', ''], [Megaphone, 'שטח ופעילות ציבורית', 'קמפיינים, מחאות ושטח', 'm-field', 'grp-field', 'text-amber-300 bg-amber-500/10 border-amber-500/30', ''], [Flag, 'המפלגה', 'מחנה פנימי ופריימריז', 'm-party', 'grp-party', 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30', ''], [BarChart3, 'צוות וסקרים', 'עוזרים וסקרים', 'm-staff', 'grp-staff', 'text-indigo-300 bg-indigo-500/10 border-indigo-500/30', ''], [Medal, 'הישגים ורקע אישי', k.opening !== 'realMk' && !Object.values(k.bio ?? {}).some(Boolean) ? 'כתבו את הביוגרפיה שלכם' : 'ביוגרפיה והישגים', 'm-ach', 'grp-ach', 'text-yellow-300 bg-yellow-500/10 border-yellow-500/30', k.pledges.filter(p => p.status === 'open').length ? `${k.pledges.filter(p => p.status === 'open').length} הבטחות` : '']] as const).map(([I, t, d, to, id, tone, badge]) => (
          <button key={id} className="card bento" data-testid={id} onClick={() => go(to)}>
            {badge && <span className="bento-badge stat-chip bg-sky-400 text-slate-950 font-extrabold" data-testid={`${id}-badge`}>{badge}</span>}
            <span className={`w-9 h-9 rounded-xl grid place-items-center border shrink-0 ${tone}`} aria-hidden><I size={18} strokeWidth={1.75} /></span>
            <span className="min-w-0"><b className="block text-sm leading-tight">{t}</b><span className="block text-[11px] text-tx2 leading-snug">{d}</span></span></button>))}
      </section>
      {!k.weekly && <section aria-label="מצב במאי"><button className="w-full rounded-xl border border-line bg-white/[.03] px-3 py-2 min-h-[56px] flex items-center gap-3 text-start opacity-90" data-testid="open-studio" onClick={() => { enterArchitect(); go('architect') }}><Clapperboard size={18} strokeWidth={1.75} className="text-tx2 shrink-0" aria-hidden /><span className="flex-1 min-w-0"><b className="block text-sm text-tx2">סטודיו במאי</b><span className="block text-[11px] text-tx2 truncate">{k.directed ? `שינית את העולם ${k.directed} פעמים` : 'כלי ארגז חול: משנים את העולם ובודקים'}</span></span><ChevronLeft size={16} strokeWidth={1.75} className="text-tx2" aria-hidden /></button></section>}
      {!canAct && !c.legacy && <p className="text-xs text-warn">נגמרו הפעולות. לחצו "סיום החודש".</p>}
      {spotOn && <Spotlight onDone={() => { try { localStorage.setItem(`spot:${g.id}`, '1') } catch { /* ignore */ } setSpotOff(true) }} />}
      {modals}
    </div>
  )
}
