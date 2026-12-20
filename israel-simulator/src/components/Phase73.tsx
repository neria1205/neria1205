import { useState } from 'react'
import { Mic } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card } from './ui'
import { SPEECH, TONES, speechBlocked, speechDone, type Tone } from '../engine/speech61'
import { playerRealRole } from '../engine/realmk'
import { followersOf, NETS } from '../engine/social'
import { publicTrust } from '../engine/career61'
import { getPlayerCabinetRole } from '../engine/cabinet24'
import { regionalPoll } from '../engine/regions'

/** One speech per kind per month (1 action). Plenum speech has a topic; the effect is decided by the engine. */
export function SpeechCard({ kind, hint, compact }: { kind: 'plenum' | 'convention' | 'activists' | 'recruit'; hint: string; compact?: boolean }) {
  const { game: g, apply } = useGame(); const d = SPEECH.kinds[kind]; const [topic, setTopic] = useState('economy'); const [tone, setTone] = useState<Tone>('state')
  const why = speechBlocked(g, kind); const done = speechDone(g, kind)
  if (compact && kind === 'plenum') return (
    <section id={`speech-${kind}`} className="card p-3 grid gap-2" data-testid={`speech-${kind}`}>
      <h3 className="font-bold text-sm flex items-center gap-1.5"><Mic size={16} strokeWidth={1.75} aria-hidden />{d.label}<span className="text-tx2 font-normal text-xs">· פעם בחודש</span></h3>
      <div className="seg !mb-0" role="radiogroup" aria-label="סגנון הנאום">{(Object.keys(TONES) as Tone[]).map(t => <button key={t} role="radio" aria-selected={tone === t} aria-checked={tone === t} data-testid={`tone-${t}`} onClick={() => setTone(t)}>{TONES[t].label}</button>)}</div>
      <div className="flex flex-wrap gap-1.5 text-[11px]" data-testid="tone-preview">{Object.keys(TONES[tone].extra).map(st => <span key={st} className="stat-chip border border-line bg-white/5 text-tx2">{STAT_HE[st] ?? st} {TONES[tone].extra[st][1] >= 0 ? '+' : '−'}</span>)}<span className="stat-chip border border-line bg-white/5 text-tx2">עוצמה ×{TONES[tone].mult}</span></div>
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
        <Btn variant="primary" className="min-h-[48px]" disabled={!!why} data-testid={`speech-go-${kind}`} onClick={() => apply({ type: 'CAREER61_SPEECH', kind, topic: kind === 'plenum' || kind === 'convention' ? topic : undefined, tone: kind === 'plenum' ? tone : undefined })}>{done ? 'נעשה החודש' : `${d.label} (פעולה)`}</Btn>
        {why && !done && <p className="text-[11px] text-warn">{why}</p>}
      </div>
    </Card>)
}

const STAT_HE: Record<string, string> = { reputation: 'מוניטין', influence: 'השפעה', recognition: 'הכרות', network: 'קשרים', integrity: 'יושרה', localStanding: 'מעמד מקומי' }
const FIELDS: { id: 'age' | 'city' | 'family' | 'education' | 'job' | 'why'; label: string; ph: string; long?: boolean }[] = [
  { id: 'age', label: 'גיל', ph: 'למשל 42' }, { id: 'city', label: 'עיר מגורים', ph: 'למשל חיפה' }, { id: 'family', label: 'מצב משפחתי', ph: 'נשוי/אה + 2' },
  { id: 'education', label: 'השכלה', ph: 'תואר או מוסד' }, { id: 'job', label: 'קריירה קודמת', ph: 'במה עבדתם לפני הפוליטיקה' },
  { id: 'why', label: 'הדרך לפוליטיקה', ph: 'ספרו במשפט או שניים מה הביא אתכם לכנסת', long: true },
]
const ENTRY: Record<string, string> = { new: 'חבר/ת כנסת חדש/ה בכנסת ה-26', out: 'כיהן/ה בכנסת היוצאת', ret: 'חוזר/ת לכנסת אחרי הפסקה', unk: 'ותק לא מצוין במקור הנתונים' }

/** "רקע אישי": real MKs get the roster data (unverified); invented characters write their own biography, chapter by chapter. */
export function BioCard() {
  const { game: g, apply } = useGame(); const k = g.career61!; const c = g.career!; const real = k.opening === 'realMk'
  const [draft, setDraft] = useState(k.bio ?? {}); const [saved, setSaved] = useState(false)
  const m = g.members.find(x => x.id === c.personId); const party = g.parties.find(p => p.id === c.partyId)
  const history = c.history.slice(0, 15)
  return (
    <Card title="רקע אישי וביוגרפיה" id="bio">
      <div className="grid gap-2.5" data-testid="bio">
        <section aria-label="פרטים אישיים" data-testid="bio-personal"><h4 className="font-bold text-sm mb-1">פרטים אישיים</h4>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[13px]">
            <div><dt className="text-[11px] text-tx2">שם</dt><dd>{c.name}</dd></div>
            {!real && <><div><dt className="text-[11px] text-tx2">גיל</dt><dd data-testid="bio-age">{k.bio?.age && Number(k.bio.age) > 0 ? Number(k.bio.age) + Math.floor(k.month / 12) : 'לא צוין'}</dd></div>
            <div><dt className="text-[11px] text-tx2">עיר / אזור</dt><dd>{k.bio?.city || 'לא צוין'}</dd></div>
            <div><dt className="text-[11px] text-tx2">מגדר</dt><dd>{k.gender === 'f' ? 'נקבה' : k.gender === 'm' ? 'זכר' : 'לא צוין'}</dd></div></>}
            <div><dt className="text-[11px] text-tx2">מפלגה</dt><dd>{party?.hebrewName ?? 'ללא מפלגה'}</dd></div>
            <div><dt className="text-[11px] text-tx2">תפקיד נוכחי</dt><dd>{getPlayerCabinetRole(g).roleTitle}</dd></div></dl></section>
        <h4 className="font-bold text-sm -mb-1">רקע וניסיון קודם</h4>
        {real ? (
          <div className="grid gap-1.5 text-sm" data-testid="bio-real">
            <div><b>{c.name}</b> · {party?.hebrewName}</div>
            <div className="flex flex-wrap gap-1.5"><Badge tone="info">{({ pm: 'ראש הממשלה', minister: 'שר/ת בממשלה ה-38', oppLeader: 'ראש/ת האופוזיציה', speaker: 'יו"ר הכנסת', leader: 'יו"ר מפלגה', chair: 'יו"ר ועדה', mk: 'חבר/ת כנסת' } as Record<string, string>)[playerRealRole(g)]}</Badge>{m && <Badge tone="mute">מקום {m.originalListPosition} ברשימה</Badge>}</div>
            {m && <ul className="grid gap-0.5 text-[13px]"><li>כניסה לכנסת: {m.entry === 'elected' ? 'נבחר/ה ברשימה' : 'נכנס/ה במקום חבר/ת כנסת אחר/ת'}</li>
              <li>ותק: {ENTRY[m.seniority ?? 'unk']}</li></ul>}
            <p className="text-[11px] text-tx2">נתוני הפתיחה מבוססים על מאגר חברי הכנסת שבמשחק ולא אומתו מול המקור הרשמי. גיל, השכלה וקורות חיים אינם מופיעים כי אין להם נתון מאומת. המשחק סאטירי ובדיוני.</p>
          </div>
        ) : (
          <div className="grid gap-2">
            {!Object.values(k.bio ?? {}).some(Boolean) && <p className="text-sm text-warn" data-testid="bio-ask">עוד לא כתבתם את הביוגרפיה של הדמות. מלאו כמה שתרצו, אפשר להשלים בהמשך.</p>}
            {FIELDS.map(f => <label key={f.id} className="grid gap-1 text-xs text-tx2">{f.label}{f.long
              ? <textarea className="input min-h-[84px]" maxLength={400} placeholder={f.ph} value={draft[f.id] ?? ''} onChange={e => { setSaved(false); setDraft({ ...draft, [f.id]: e.target.value }) }} />
              : <input className="input" maxLength={80} placeholder={f.ph} value={draft[f.id] ?? ''} onChange={e => { setSaved(false); setDraft({ ...draft, [f.id]: e.target.value }) }} />}</label>)}
            <Btn variant="primary" className="min-h-[48px]" data-testid="bio-save" onClick={() => { if (apply({ type: 'CAREER61_BIO', bio: draft })) setSaved(true) }}>{saved ? 'נשמר ✓' : 'שמירת הביוגרפיה'}</Btn>
          </div>)}
        <div><h4 className="font-bold text-sm mb-1">ציר זמן והישגים בכנסת (מתעדכן לבד)</h4>
          <ul className="grid gap-1 text-xs text-tx2" data-testid="bio-history">{history.map((h, i) => <li key={i}><bdi dir="ltr">{h.date}</bdi> · {h.text}</li>)}</ul></div>
      </div>
    </Card>)
}

/** "הפופולריות שלי": personal standing, trend of the last months and the regions where the player's party is strongest/weakest. */
export function PopularityCard() {
  const { game: g } = useGame(); const k = g.career61!; const c = g.career!
  const fol = NETS.reduce((n, id) => n + followersOf(g, id), 0); const h = (k.popHistory ?? []).slice(-6)
  const mine = c.partyId; const rows = mine ? regionalPoll(g).map(r => ({ r, pct: r.shares.find(x => x.partyId === mine)?.pct ?? 0 })).sort((a, b) => b.pct - a.pct) : []
  const cell = (l: string, v: string, tid: string) => <div><div className="text-[11px] text-tx2">{l}</div><b data-testid={tid} dir="ltr">{v}</b></div>
  return (
    <Card title="הפופולריות שלי" id="popularity">
      <div className="grid gap-3" data-testid="my-pop">
        <div className="grid grid-cols-3 gap-2 text-center">{cell('הכרות בציבור', `${Math.round(c.recognition)}%`, 'pop-rec')}{cell('אמון הציבור', `${publicTrust(g)}`, 'pop-trust')}{cell('עוקבים', fol.toLocaleString('he-IL'), 'pop-fol')}</div>
        <div><div className="text-xs font-bold mb-1">מגמה בחודשים האחרונים</div>
          {h.length < 2 ? <p className="text-[11px] text-tx2">המגמה תופיע אחרי החודש הראשון.</p> : <ul className="grid gap-1" data-testid="pop-trend">{h.map(x => <li key={x.month} className="flex items-center gap-2 text-xs"><span className="w-14 text-tx2">חודש {x.month + 1}</span><span className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden" dir="ltr"><i className="block h-full bg-accent" style={{ width: `${x.recognition}%` }} /></span><b dir="ltr" className="w-8 text-end">{x.recognition}</b></li>)}</ul>}</div>
        {rows.length > 0 && <div className="grid grid-cols-2 gap-2 text-xs" data-testid="pop-regions"><div><div className="font-bold mb-0.5">חזק באזורים</div>{rows.slice(0, 2).map(x => <div key={x.r.id}>{x.r.name} · <bdi dir="ltr">{x.pct}%</bdi></div>)}</div><div><div className="font-bold mb-0.5">חלש באזורים</div>{rows.slice(-2).reverse().map(x => <div key={x.r.id}>{x.r.name} · <bdi dir="ltr">{x.pct}%</bdi></div>)}</div></div>}
        <p className="text-[11px] text-tx2">התמיכה באזורים היא של המפלגה שלכם בסקר, מדד פנימי של המשחק.</p>
      </div>
    </Card>)
}
