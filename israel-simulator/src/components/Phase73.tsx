import { TraitRows, BioHintPills } from './BioTraits'
import { useState } from 'react'
import { CalendarClock, Mic, Pencil, TrendingUp } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Modal } from './ui'
import { SPEECH, TONES, speechBlocked, speechDone, type Tone, type Kind } from '../engine/speech61'
import { playerRealRole } from '../engine/realmk'
import { followersOf, NETS } from '../engine/social'
import { publicTrust } from '../engine/career61'
import { getPlayerCabinetRole } from '../engine/cabinet24'
import { regionalPoll } from '../engine/regions'

/** One speech per kind per month (1 action). Plenum speech has a topic; the effect is decided by the engine. */
export function SpeechCard({ kind, hint, compact }: { kind: Kind; hint: string; compact?: boolean }) {
  const { game: g, apply } = useGame(); const d = SPEECH.kinds[kind]; const [topic, setTopic] = useState('economy'); const [tone, setTone] = useState<Tone>('state')
  const why = speechBlocked(g, kind); const done = speechDone(g, kind)
  if (compact && kind === 'plenum') return (
    <section id={`speech-${kind}`} className="card p-3 grid gap-2" data-testid={`speech-${kind}`}>
      <h3 className="font-bold text-sm flex items-center gap-1.5"><Mic size={16} strokeWidth={1.75} aria-hidden />{d.label}<span className="text-tx2 font-normal text-xs">· פעם בחודש</span></h3>
      <div className="seg !mb-0" role="radiogroup" aria-label="סגנון הנאום">{(Object.keys(TONES) as Tone[]).map(t => <button key={t} role="radio" aria-selected={tone === t} aria-checked={tone === t} data-testid={`tone-${t}`} onClick={() => setTone(t)}>{TONES[t].label}</button>)}</div>
      <div className="flex flex-wrap gap-1.5 text-[11px]" data-testid="tone-preview">{Object.keys(TONES[tone].extra).map(st => <span key={st} className="stat-chip border border-line bg-white/5 text-tx2">{STAT_HE[st] ?? st} {TONES[tone].extra[st][1] >= 0 ? '+' : '−'}</span>)}<span className="stat-chip border border-line bg-white/5 text-tx2">עוצמה ×{TONES[tone].mult}</span></div>
      <BioHintPills ctx={{ kind: 'speech', topic, tone }} />
      <div className="flex items-end gap-2"><label className="grid gap-1 text-[11px] text-tx2 flex-1 min-w-0">נושא<select aria-label="נושא הנאום" className="input" value={topic} onChange={e => setTopic(e.target.value)}>{Object.entries(SPEECH.topics).map(([id, l]) => <option key={id} value={id}>{l as string}</option>)}</select></label>
        <Btn variant="primary" className="min-h-[44px] shrink-0 px-4" disabled={!!why} data-testid={`speech-go-${kind}`} onClick={() => apply({ type: 'CAREER61_SPEECH', kind, topic, tone })}><Mic size={15} strokeWidth={1.75} aria-hidden />{done ? 'נעשה החודש' : 'נאום (פעולה)'}</Btn></div>
      {why && !done && <p className="text-[11px] text-warn">{why}</p>}
    </section>)
  return (
    <Card title={d.label} id={`speech-${kind}`}>
      <div className="grid gap-2" data-testid={`speech-${kind}`}>
        <p className="text-xs text-tx2">{hint}</p>
        {kind === 'plenum' && <div className="flex gap-1.5" role="radiogroup" aria-label="סגנון הנאום">{(Object.keys(TONES) as Tone[]).map(t => <Btn key={t} size="sm" role="radio" aria-checked={tone === t} data-testid={`tone-${t}`} variant={tone === t ? 'primary' : 'default'} className="min-h-[44px] flex-1" onClick={() => setTone(t)}>{TONES[t].label}</Btn>)}</div>}
        {(kind === 'plenum' || kind === 'convention') && <label className="grid gap-1 text-xs text-tx2">נושא<select aria-label="נושא הנאום" className="input" value={topic} onChange={e => setTopic(e.target.value)}>{Object.entries(SPEECH.topics).map(([id, l]) => <option key={id} value={id}>{l}</option>)}</select></label>}
        {(kind === 'plenum' || kind === 'convention') && <BioHintPills ctx={{ kind: 'speech', topic, tone: kind === 'plenum' ? tone : undefined }} />}
        <Btn variant="primary" className="min-h-[48px]" disabled={!!why} data-testid={`speech-go-${kind}`} onClick={() => apply({ type: 'CAREER61_SPEECH', kind, topic: kind === 'plenum' || kind === 'convention' ? topic : undefined, tone: kind === 'plenum' ? tone : undefined })}>{done ? 'נעשה החודש' : `${d.label} (פעולה)`}</Btn>
        {why && !done && <p className="text-[11px] text-warn">{why}</p>}
      </div>
    </Card>)
}

const STAT_HE: Record<string, string> = { reputation: 'מוניטין', influence: 'השפעה', recognition: 'הכרות', network: 'קשרים', integrity: 'יושרה', localStanding: 'מעמד מקומי' }
/** editable defaults derived from the chosen background (never stated as fact about a real person) */
export const BG_BIO: Record<string, { education: string; job: string }> = {
  military: { education: 'תואר ראשון בלימודי ביטחון ומדינה', job: 'קצין בכיר בצה"ל' }, local: { education: 'תואר בניהול ציבורי', job: 'חבר מועצת העיר' },
  media: { education: 'תואר בתקשורת', job: 'כתב ופרשן' }, academia: { education: 'דוקטורט במדע המדינה', job: 'מרצה וחוקר באוניברסיטה' },
  business: { education: 'תואר במנהל עסקים', job: 'יזם ומנהל חברה' }, activism: { education: 'תואר במדעי החברה', job: 'פעיל חברתי ומנהל עמותה' },
  law: { education: 'תואר במשפטים', job: 'עורך דין' }, economist: { education: 'תואר שני בכלכלה', job: 'כלכלן במשק הפרטי' },
}
const FIELDS: { id: 'age' | 'city' | 'family' | 'education' | 'job' | 'why'; label: string; ph: string; long?: boolean }[] = [
  { id: 'age', label: 'גיל', ph: 'למשל 42' }, { id: 'city', label: 'עיר מגורים', ph: 'למשל חיפה' }, { id: 'family', label: 'מצב משפחתי', ph: 'נשוי/אה + 2' },
  { id: 'education', label: 'השכלה', ph: 'תואר או מוסד' }, { id: 'job', label: 'קריירה קודמת', ph: 'במה עבדתם לפני הפוליטיקה' },
  { id: 'why', label: 'הדרך לפוליטיקה', ph: 'ספרו במשפט או שניים מה הביא אתכם לכנסת', long: true },
]
const ENTRY: Record<string, string> = { new: 'חבר/ת כנסת חדש/ה בכנסת ה-26', out: 'כיהן/ה בכנסת היוצאת', ret: 'חוזר/ת לכנסת אחרי הפסקה', unk: 'ותק לא מצוין במקור הנתונים' }

/** "רקע אישי": real MKs get the roster data (unverified); invented characters write their own biography, chapter by chapter. */
export function BioCard() {
  const { game: g, apply } = useGame(); const k = g.career61!; const c = g.career!; const real = k.opening === 'realMk'
  const [draft, setDraft] = useState({ education: BG_BIO[k.background]?.education, job: BG_BIO[k.background]?.job, ...(k.bio ?? {}) }); const [saved, setSaved] = useState(false); const [edit, setEdit] = useState(false)
  const m = g.members.find(x => x.id === c.personId); const party = g.parties.find(p => p.id === c.partyId)
  const history = c.history.slice(0, 15)
  const kv = (l: string, v: string, tid?: string) => <div className="px-2.5 py-1.5"><dt className="text-[11px] text-tx2">{l}</dt><dd className="text-sm font-semibold" data-testid={tid}>{v}</dd></div>
  return (
    <div className="grid gap-3" id="bio">
      <div className="card p-3 grid gap-3" data-testid="bio">
        <div className="flex items-center gap-3" data-testid="bio-personal"><span className="w-12 h-12 rounded-full grid place-items-center bg-accent/15 border border-accent/40 text-accent font-black text-lg shrink-0" aria-hidden>{c.name.slice(0, 1)}</span>
          <div className="min-w-0 flex-1"><b className="text-lg leading-tight block truncate">{c.name}</b><span className="text-xs text-tx2 block truncate">{getPlayerCabinetRole(g).roleTitle} · {party?.hebrewName ?? 'ללא מפלגה'}</span></div>
          {!real && (g.architect?.active || !Object.values(k.bio ?? {}).some(Boolean)) && <Btn size="sm" className="min-h-[44px] shrink-0" onClick={() => setEdit(true)} data-testid="bio-edit"><Pencil size={14} aria-hidden />ערוך ביוגרפיה</Btn>}</div>
        {real ? (
          <div className="grid gap-1.5 text-sm" data-testid="bio-real">
            <div className="flex flex-wrap gap-1.5"><Badge tone="info">{({ pm: 'ראש הממשלה', minister: 'שר/ת בממשלה ה-38', oppLeader: 'ראש/ת האופוזיציה', speaker: 'יו"ר הכנסת', leader: 'יו"ר מפלגה', chair: 'יו"ר ועדה', mk: 'חבר/ת כנסת' } as Record<string, string>)[playerRealRole(g)]}</Badge>{m && <Badge tone="mute">מקום {m.originalListPosition} ברשימה</Badge>}</div>
            {m && <ul className="grid gap-0.5 text-[13px]"><li>כניסה לכנסת: {m.entry === 'elected' ? 'נבחר/ה ברשימה' : 'נכנס/ה במקום חבר/ת כנסת אחר/ת'}</li><li>ותק: {ENTRY[m.seniority ?? 'unk']}</li></ul>}
            <p className="text-[11px] text-tx2">נתוני הפתיחה מבוססים על מאגר חברי הכנסת שבמשחק ולא אומתו מול המקור הרשמי. גיל, השכלה וקורות חיים אינם מופיעים כי אין להם נתון מאומת. המשחק סאטירי ובדיוני.</p>
          </div>
        ) : (
          <dl className="grid grid-cols-2 rounded-xl border border-line bg-white/[0.03] divide-x divide-x-reverse divide-line [&>div:nth-child(n+3)]:border-t [&>div:nth-child(n+3)]:border-line">
            {kv('גיל', k.bio?.age && Number(k.bio.age) > 0 ? String(Number(k.bio.age) + Math.floor(k.month / 12)) : 'לא צוין', 'bio-age')}{kv('עיר', k.bio?.city || 'לא צוין')}{kv('השכלה', k.bio?.education || BG_BIO[k.background]?.education || 'לא צוין')}{kv('קריירה קודמת', k.bio?.job || BG_BIO[k.background]?.job || 'לא צוין')}</dl>)}
        {!real && k.bio?.why && <div className="rounded-xl border border-line bg-white/[0.03] p-2.5 grid gap-2" data-testid="bio-text"><span className="text-[11px] text-tx2">ביוגרפיה אישית</span><p className="text-sm">{k.bio.why}</p>{!!k.bioTraits?.length && <TraitRows traits={k.bioTraits} />}</div>}
      </div>
      <div className="card p-3 grid gap-2" data-testid="bio-timeline"><h3 className="font-extrabold text-sm inline-flex items-center gap-1.5"><CalendarClock size={16} aria-hidden />ציר זמן בכנסת</h3>
        <ol className="relative grid gap-3 ps-5 before:content-[''] before:absolute before:inset-y-1 before:start-[5px] before:w-0.5 before:bg-accent/40" data-testid="bio-history">{history.map((h, i) => <li key={i} className="relative text-sm"><i className="absolute -start-5 top-1.5 w-3 h-3 rounded-full bg-accent shadow-[0_0_8px_var(--color-accent)]" aria-hidden /><bdi dir="ltr" className="block text-xs font-bold text-accent">{h.date}</bdi>{h.text}</li>)}</ol></div>
      <Modal open={edit} onClose={() => setEdit(false)} title="עריכת ביוגרפיה">
        <div className="grid gap-2">
          {!Object.values(k.bio ?? {}).some(Boolean) && <p className="text-sm text-warn" data-testid="bio-ask">עוד לא כתבתם את הביוגרפיה של הדמות. מלאו כמה שתרצו, אפשר להשלים בהמשך.</p>}
          {FIELDS.map(f => <label key={f.id} className="grid gap-1 text-xs text-tx2">{f.label}{f.long
            ? <textarea className="input min-h-[84px]" maxLength={400} placeholder={f.ph} value={draft[f.id] ?? ''} onChange={e => { setSaved(false); setDraft({ ...draft, [f.id]: e.target.value }) }} />
            : <input className="input" maxLength={80} placeholder={f.ph} value={draft[f.id] ?? ''} onChange={e => { setSaved(false); setDraft({ ...draft, [f.id]: e.target.value }) }} />}</label>)}
          <Btn variant="primary" className="min-h-[48px]" data-testid="bio-save" onClick={() => { if (apply({ type: 'CAREER61_BIO', bio: draft })) { setSaved(true); setEdit(false) } }}>{saved ? 'נשמר' : 'שמירת הביוגרפיה'}</Btn>
        </div>
      </Modal>
    </div>)
}

/** "הפופולריות שלי": 3 KPI tiles, a sparkline of the recent trend and region chips (strong / weak). */
export function PopularityCard() {
  const { game: g } = useGame(); const k = g.career61!; const c = g.career!
  const fol = NETS.reduce((n, id) => n + followersOf(g, id), 0); const h = (k.popHistory ?? []).slice(-6)
  const mine = c.partyId; const rows = mine ? regionalPoll(g).map(r => ({ r, pct: r.shares.find(x => x.partyId === mine)?.pct ?? 0 })).sort((a, b) => b.pct - a.pct) : []
  const fmtF = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${n}`)
  const tile = (l: string, v: string, tid: string) => <div className="rounded-xl border border-line bg-white/[0.03] p-2 text-center"><div className="text-[11px] text-tx2">{l}</div><b className="text-lg tabular-nums" data-testid={tid} dir="ltr">{v}</b></div>
  const vals = h.map(x => x.trust); const lo = Math.min(...vals); const hi = Math.max(...vals, lo + 1)
  const pts = vals.map((v, i) => `${(i / Math.max(1, vals.length - 1)) * 100},${28 - ((v - lo) / (hi - lo)) * 24}`).join(' ')
  const chipC = (t: 'up' | 'down') => `inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold ${t === 'up' ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/40' : 'text-rose-300 bg-rose-500/10 border-rose-500/40'}`
  return (
    <Card title={<span className="inline-flex items-center gap-1.5"><TrendingUp size={16} aria-hidden />הפופולריות שלי</span>} id="popularity">
      <div className="grid gap-2.5" data-testid="my-pop">
        <div className="grid grid-cols-3 gap-2">{tile('הכרות', `${Math.round(c.recognition)}%`, 'pop-rec')}{tile('אמון', `${publicTrust(g)}`, 'pop-trust')}{tile('עוקבים', fmtF(fol), 'pop-fol')}</div>
        <div className="rounded-xl border border-line bg-white/[0.03] px-3 py-2 flex items-center gap-3" data-testid="pop-trend">
          <svg viewBox="0 0 100 32" className="h-8 w-24 shrink-0 text-accent" preserveAspectRatio="none" aria-hidden>{h.length >= 2 ? <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" /> : <polyline points="0,22 25,16 50,20 75,12 100,15" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" opacity=".6" vectorEffect="non-scaling-stroke" />}</svg>
          <span className="text-[11px] text-tx2">{h.length < 2 ? 'מגמה חודשית · תתעדכן מחודש 2' : `מגמת אמון ב-${h.length} החודשים האחרונים`}</span></div>
        {rows.length > 0 && <div className="grid gap-1.5 text-xs" data-testid="pop-regions">
          <div className="flex flex-wrap items-center gap-1.5"><b className="text-tx2">חזק:</b>{rows.slice(0, 2).map(x => <span key={x.r.id} className={chipC('up')}>{x.r.name} <bdi dir="ltr" className="ms-1">{x.pct}%</bdi></span>)}</div>
          <div className="flex flex-wrap items-center gap-1.5"><b className="text-tx2">חלש:</b>{rows.slice(-2).reverse().map(x => <span key={x.r.id} className={chipC('down')}>{x.r.name}</span>)}</div></div>}
        <p className="text-[11px] text-tx2">התמיכה באזורים היא של המפלגה שלכם בסקר, מדד פנימי של המשחק.</p>
      </div>
    </Card>)
}
