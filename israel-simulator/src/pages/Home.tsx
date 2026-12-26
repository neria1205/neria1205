import { SaveTransfer } from '../components/SaveTransfer'
import { ROSTER_LABEL, type RosterMode } from '../engine/roster'
import { DISCLAIMER } from '../utils/disclaimer'
import { useMemo, useRef, useState } from 'react'
import { Copy, Dices, Download, FolderOpen, Info, Landmark, Pencil, Star, Play, Plus, TrendingUp, User, UserCheck, UserPlus, Check, FileText, Settings, Trash2, Trophy, Wrench } from 'lucide-react'
import { useGame, type NewGameOptions } from '../store/gameStore'
import { Badge, Btn, Card, Confirm, Empty, Field, Modal } from '../components/ui'
import { go } from '../utils/useRoute'
import { hemicycle } from '../engine/seats'
import { C61, OPENINGS, PICKER_BACKGROUNDS } from '../engine/career61'
import { gnd, RANDOM_FIRST, RANDOM_LAST } from '../utils/gender'
const RANDOM_CITY = ['חיפה', 'באר שבע', 'נתניה', 'תל אביב', 'ירושלים', 'עפולה', 'אשקלון', 'כרמיאל', 'רעננה', 'לוד']
import type { Background61, Difficulty61, Opening61 } from '../types'
import { isoWeek, weeklySetup } from '../engine/weekly'
import { bestOf, loadWeekly } from '../utils/weeklyHistory'
import { RealMkPicker } from '../components/RealMkPicker'
import { NewCareerExtras, PublicFigurePicker } from '../components/NewCareerExtras'
import type { PlayerAxes } from '../engine/playerAxes'
import { BioPreview } from '../components/BioTraits'
import { parseBiographyTraits, BIO } from '../engine/biographyTraits'
import { realMkRoster } from '../engine/realmk'
import { newDefaultGame } from '../engine/scenario38'

function Hemi61() {
  const pts = hemicycle(120, 300, 150).sort((a, b) => a.angle - b.angle)
  return (
    <div data-testid="hemi61">
      <svg viewBox="-8 -8 316 166" className="w-full max-w-[340px] mx-auto block" role="img" aria-label="120 מושבים בכנסת, 61 נדרשים לרוב">
        {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={5} fill={i < 61 ? '#f59e0b' : '#2a3a57'} />)}
      </svg>
      <div className="num text-3xl font-black text-center mt-1" dir="ltr">61 / 120</div>
    </div>)
}

const MODES = [
  { id: 'bottom_of_list', Ic: User, title: 'ח"כ בתחתית הרשימה', sub: 'מתחילים כבר בכנסת, בסוף הרשימה של מפלגה קיימת.' },
  { id: 'from_scratch', Ic: TrendingUp, title: 'קריירה מאפס (מחוץ לכנסת)', sub: 'מתחילים מחוץ לכנסת עם הכרות נמוכה ומטפסים כל הדרך למעלה.' },
  { id: 'public_figure', Ic: Star, title: 'איש ציבור מוכר', sub: 'נכנסים לנעלי דמות ציבורית אמיתית מחוץ לכנסת: עסקים, ביטחון, אקדמיה, ארגונים או רשת.' },
  { id: 'real_mk', Ic: UserCheck, title: 'לשחק ח"כ אמיתי', sub: 'נכנסים לנעלי ח"כ, שר או ראש ממשלה מהכנסת ה-26.' },
] as const
const SCENARIOS: { id: NewGameOptions['scenario']; title: string; desc: string }[] = [
  { id: 'gov38', title: 'הממשלה ה-38', desc: 'התחלה מהירה: ממשלה פעילה לפי המצב ב-2026, כולל כל התיקים והסיעות.' },
  { id: 'blank', title: 'בחירות ריקות', desc: 'כנסת ה-26 לפני הרכבת ממשלה: מגדירים תוצאות, מרכיבים קואליציה ומתחילים.' },
  { id: 'unity', title: 'ממשלת אחדות לאומית', desc: 'ממשלה רחבה סביב המרכז, כנקודת פתיחה לתסריטי אחדות.' },
]
const fmt = (iso: string) => new Date(iso).toLocaleString('he-IL', { dateStyle: 'medium', timeStyle: 'short' })

export default function Home({ onEnter }: { onEnter: () => void }) {
  const deleteCareer = useGame(s => s.deleteCurrent)
  const { game: g, saves, loadSave, removeSave, renameSave, duplicate, exportById, startScenario, saveNow } = useGame()
  const [delCareer, setDelCareer] = useState(false); const [newOpen, setNewOpen] = useState(false); const [info, setInfo] = useState(false); const [del, setDel] = useState<string | null>(null)
  const [ren, setRen] = useState<{ id: string; name: string } | null>(null); const [showBackups, setShowBackups] = useState(false)
  const [nf, setNf] = useState<NewGameOptions & { name: string }>({ name: '', scenario: 'gov38', startDate: '', difficulty: 'normal', turnLength: 'month', autonomy: 'auto', rosterMode: 'real', mode: 'free', characterName: '', consequential: true, llm: false })
  const [cOpen, setCOpen] = useState(false); const [loadOpen, setLoadOpen] = useState(false)
  const [cf, setCf] = useState<{ gender: 'm' | 'f'; name: string; opening: Opening61; background: Background61; difficulty: Difficulty61; partyId: string; personId: string; age: string; city: string; why: string; partyName: string; orientation: string }>({ partyName: '', orientation: 'center', age: '', city: '', why: '', personId: '', name: '', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: '', gender: 'f' as 'm' | 'f' })
  const [wOpen, setWOpen] = useState(false); const startWeekly = useGame(s => s.startWeekly)
  const week = isoWeek(new Date()); const wsu = weeklySetup(week); const wHist = wOpen ? loadWeekly() : []
  const startCareer61 = useGame(s => s.startCareer61); const enterArchitect = useGame(s => s.enterArchitect)
  const [ext, setExt] = useState<{ figId: string; figLean?: number; axes?: PlayerAxes; scenario: 'gov38' | 'blank' | 'unity' }>({ figId: '', scenario: 'gov38' })
  const mode = cf.opening === 'backbench' ? 'bottom_of_list' : cf.opening === 'realMk' ? 'real_mk' : cf.opening === 'publicFigure' ? 'public_figure' : 'from_scratch'
  const selectMode = (m: string) => setCf({ ...cf, opening: m === 'bottom_of_list' ? 'backbench' : m === 'real_mk' ? 'realMk' : m === 'public_figure' ? 'publicFigure' : cf.opening === 'founder' ? 'founder' : 'activist' })
  const bioTraits = useMemo(() => (cf.opening === 'realMk' ? [] : parseBiographyTraits({ bioText: cf.why, age: Number(cf.age) || undefined, city: cf.city })), [cf.opening, cf.why, cf.age, cf.city])
  const realRows = useMemo(() => (cOpen && cf.opening === 'realMk' ? realMkRoster(newDefaultGame('x', 1)) : []), [cOpen, cf.opening])
  const actives = g.parties.filter(p => p.seats > 0 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)
  const list = useRef<HTMLDivElement>(null)
  const worlds = saves.filter(s => s.kind === 'save' || !s.kind); const backups = saves.filter(s => s.kind === 'backup')
  const download = async (id: string, name: string) => { const t = await exportById(id); if (!t) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = `israel-sim-${name.replace(/\s+/g, '-')}.json`; a.click(); URL.revokeObjectURL(a.href) }
  const enter = (fn?: () => void | Promise<unknown>) => async () => { await fn?.(); onEnter() }
  return (
    <div className="h-full overflow-y-auto" style={{ background: 'radial-gradient(1200px 600px at 80% -10%, #1b2c4a 0%, #0b1220 55%, #070b14 100%)' }}>
      <div className="max-w-3xl mx-auto px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] grid gap-4">
        <header className="pt-4">
          <div className="text-[11px] tracking-[.25em] text-[#f59e0b] font-bold">THE POLITICAL SIMULATOR</div>
          <h1 className="text-4xl sm:text-5xl font-black mt-1 flex items-center gap-2.5">ישראל <span aria-hidden className="w-10 h-10 rounded-xl grid place-items-center bg-sky-500/10 border border-sky-500/40 text-sky-300"><Landmark size={22} strokeWidth={1.75} /></span></h1>
          <p className="text-tx2 text-sm mt-1">סימולטור פוליטי חי: אתם האדריכלים, והעולם מגיב.</p>
        </header>

        {g.career61 && g.career && <section className="card p-3 flex items-center gap-3 border-accent/50" aria-label="המשך" data-testid="continue-card">
          <span className="w-10 h-10 rounded-xl grid place-items-center bg-accent/15 border border-accent/40 text-accent shrink-0"><Play size={18} strokeWidth={1.75} /></span>
          <div className="min-w-0 flex-1 leading-tight"><div className="text-[11px] text-tx2">הקריירה שלך</div><div className="font-bold truncate">{g.career.name}</div></div>
          <button type="button" className="shrink-0 w-11 h-11 rounded-xl border border-line grid place-items-center text-rose-300 hover:bg-rose-500/10" aria-label="מחיקת הקריירה" data-testid="delete-career" onClick={() => setDelCareer(true)}><Trash2 size={18} strokeWidth={1.75} aria-hidden /></button>
          <Btn variant="primary" className="min-h-[44px]" onClick={onEnter} data-testid="continue-career">המשך</Btn>
        </section>}

        <section className="card p-4 border-amber-400/60 grid gap-3 relative overflow-hidden" aria-label="התחלת קריירה"><div aria-hidden className="absolute top-0 inset-x-0 h-1 bg-gradient-to-l from-amber-400 via-sky-400 to-blue-500" />
          <Hemi61 />
          <p className="text-center text-sm text-tx2">אספו 61 ח"כים. בנו קריירה פוליטית חודש אחרי חודש.</p>
          <button className="btn btn-primary w-full min-h-[60px] text-xl font-black" data-testid="start-career" onClick={() => setCOpen(true)}><Play size={22} />קריירה ל-61</button>
        </section>

        <button className="card p-3 flex items-center gap-3 text-start active:scale-[.98] transition min-h-[64px]" data-testid="start-sandbox" onClick={() => { enterArchitect(); onEnter(); go('architect') }}>
          <span className="w-10 h-10 rounded-xl grid place-items-center bg-sky-500/10 border border-sky-500/30 text-sky-300 shrink-0"><Wrench size={20} strokeWidth={1.75} /></span>
          <span className="min-w-0"><span className="block text-sm font-bold">מצב במאי / ארגז חול</span><span className="block text-[11px] text-tx2">שליטה מלאה בעולם: עורכים, מזריקים, ורואים מה קורה</span></span></button>

        <div className="grid grid-cols-4 gap-2" aria-label="כלים">
          {([[FolderOpen, 'טעינה', () => setLoadOpen(true), 'open-load'], [Plus, 'עולם חדש', () => setNewOpen(true), 'open-new'], [Settings, 'הגדרות', () => { onEnter(); go('settings') }, 'open-settings'], [Info, 'אודות', () => setInfo(true), 'open-about']] as const).map(([Ic, t, fn, id]) => (
            <button key={t} data-testid={id} onClick={fn} className="card min-h-[64px] p-2 flex flex-col items-center justify-center gap-1 text-[12px] font-bold active:scale-[.97] transition"><Ic size={18} strokeWidth={1.75} className="text-sky-300" />{t}</button>))}
        </div>
        <button className="inline-flex items-center gap-1.5 justify-self-center min-h-[44px] px-4 rounded-full border border-line text-[12px] font-bold text-tx2 active:scale-[.97] transition" data-testid="weekly-open" onClick={() => setWOpen(true)}><Trophy size={14} strokeWidth={1.75} aria-hidden />אתגר השבוע</button>
        <p className="flex items-start gap-2 rounded-xl border border-line/60 bg-black/20 p-3 text-[11px] text-tx2" data-testid="disclaimer-top"><Info size={14} strokeWidth={1.75} className="shrink-0 mt-0.5" aria-hidden />{DISCLAIMER}</p>
      </div>

      <Modal open={loadOpen} onClose={() => setLoadOpen(false)} title={`עולמות שמורים (${worlds.length})`}>
        <div ref={list} className="grid gap-2">
          <div className="flex items-center justify-between gap-2"><span className="text-xs text-tx2">לחיצה על "טעינה" פותחת את העולם</span>
            <div className="flex gap-2"><SaveTransfer size="sm" onImported={onEnter} /><Btn size="sm" onClick={() => void saveNow()}>שמור עכשיו</Btn></div>
</div>
          {worlds.length === 0 && <Card><Empty>אין עדיין שמירות. המשחק הנוכחי יישמר אוטומטית.</Empty></Card>}
          {worlds.map(s => (
            <article key={s.id} className={`card p-3 grid gap-2 ${s.id === g.id ? 'border-accent/60' : ''}`}>
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="font-bold truncate">{s.name}</h3><div className="text-[11px] text-tx2">{s.scenario ?? '-'} · {s.date} · תור {s.turn}</div></div>{s.id === g.id ? <Badge tone="ok">פעיל</Badge> : <Badge tone="mute">שמור</Badge>}</div>
              <div className="text-xs text-tx2">ראש הממשלה: <b className="text-tx">{s.pm ?? '-'}</b>{s.career ? <> · קריירה: {s.career}</> : null}{s.government ? <> · {s.government}</> : null}</div>
              <div className="text-[11px] text-tx2">נשמר: {fmt(s.updatedAt)}</div>
              <div className="flex flex-wrap gap-1.5">
                <Btn size="sm" variant="primary" onClick={enter(() => s.id === g.id ? undefined : loadSave(s.id))}>{s.id === g.id ? 'המשך' : 'טעינה'}</Btn>
                <Btn size="sm" aria-label="שכפול" onClick={() => void duplicate(s.id)}><Copy size={13} />שכפול</Btn>
                <Btn size="sm" aria-label="שינוי שם" onClick={() => setRen({ id: s.id, name: s.name })}><Pencil size={13} />שם</Btn>
                <Btn size="sm" aria-label="ייצוא" onClick={() => void download(s.id, s.name)}><Download size={13} /></Btn>
                <Btn size="sm" variant="danger" aria-label="מחיקה" onClick={() => setDel(s.id)}><Trash2 size={13} /></Btn></div>
            </article>))}
          {backups.length > 0 && <div><Btn size="sm" onClick={() => setShowBackups(v => !v)}>{showBackups ? 'הסתר' : 'הצג'} גיבויים ({backups.length})</Btn>
            {showBackups && <ul className="mt-2 grid gap-1.5">{backups.map(s => <li key={s.id} className="card p-2 flex items-center gap-2 text-xs"><span className="flex-1 min-w-0 truncate">{s.name}<br /><span className="text-tx2">{s.date} · {fmt(s.updatedAt)}</span></span><Btn size="sm" onClick={enter(() => loadSave(s.id))}>שחזור</Btn><Btn size="sm" variant="danger" aria-label="מחיקת גיבוי" onClick={() => void removeSave(s.id)}><Trash2 size={13} /></Btn></li>)}</ul>}</div>}
        </div>
      </Modal>

      <Modal open={cOpen} onClose={() => setCOpen(false)} title={<span className="inline-flex items-center gap-2"><UserPlus size={18} strokeWidth={1.75} className="text-sky-300" aria-hidden />קריירה חדשה</span>} full>
        <div className="grid gap-3 text-sm pb-2" data-testid="career-form">
          <div className="grid gap-1.5" data-testid="opening-modes"><span className="text-xs text-tx2">מסלול פתיחה</span><div className="grid gap-2" role="radiogroup" aria-label="פתיחה">{MODES.map(m => { const on = mode === m.id; return <button key={m.id} role="radio" aria-checked={on} data-testid={`mode-${m.id}`} onClick={() => selectMode(m.id)} className={`relative text-start card p-3 min-h-[64px] flex items-center gap-3 ${on ? '!border-2 !border-[#38bdf8] bg-[#38bdf8]/10' : ''}`}><span className="w-9 h-9 rounded-xl grid place-items-center bg-sky-500/10 border border-sky-500/30 text-sky-300 shrink-0" aria-hidden><m.Ic size={18} strokeWidth={1.75} /></span><span className="min-w-0 flex-1"><b className="block text-[14px] leading-tight">{m.title}</b><span className="block text-[11.5px] text-tx2 leading-snug">{m.sub}</span></span>{on && <span aria-hidden className="shrink-0 w-6 h-6 rounded-full bg-[#38bdf8] text-[#0b1120] grid place-items-center"><Check size={14} strokeWidth={3} /></span>}</button> })}</div></div>
          {mode === 'from_scratch' && <div className="seg !mb-0" role="radiogroup" aria-label="סוג הקריירה מאפס" data-testid="scratch-toggle">{([['activist', 'פעיל שטח במפלגה'], ['founder', 'הקמת מפלגה חדשה']] as const).map(([id, l]) => <button key={id} role="radio" aria-checked={cf.opening === id} aria-selected={cf.opening === id} data-testid={`sub-${id}`} className="min-h-[44px]" onClick={() => setCf({ ...cf, opening: id })}>{l}</button>)}</div>}
          {cf.opening !== 'realMk' && <div className="grid gap-1.5" role="radiogroup" aria-label="מגדר"><span className="text-xs text-tx2">פנייה אליכם</span><div className="flex gap-2">{([['m', 'זכר'], ['f', 'נקבה']] as const).map(([id, l]) => <button key={id} role="radio" aria-checked={cf.gender === id} data-testid={`gender-${id}`} className={`relative card p-2.5 min-h-[48px] flex-1 font-bold ${cf.gender === id ? '!border-2 !border-[#38bdf8] bg-[#38bdf8]/10' : ''}`} onClick={() => setCf({ ...cf, gender: id })}>{cf.gender === id && <span aria-hidden className="absolute top-1 left-1 w-4 h-4 rounded-full bg-[#38bdf8] text-[#0b1120] grid place-items-center"><Check size={11} strokeWidth={3} /></span>}{l}</button>)}</div></div>}
          {cf.opening !== 'realMk' && <Field label="שם הדמות שלך"><div className="flex gap-2"><input aria-label="שם הדמות שלך" className="input flex-1" value={cf.name} onChange={e => setCf({ ...cf, name: e.target.value })} /><Btn aria-label="שם אקראי" data-testid="random-name" className="min-h-[44px] min-w-[48px]" onClick={() => setCf({ ...cf, name: `${RANDOM_FIRST[cf.gender][Math.floor(Math.random() * 10)]} ${RANDOM_LAST[Math.floor(Math.random() * 10)]}`, age: String(28 + Math.floor(Math.random() * 35)), city: RANDOM_CITY[Math.floor(Math.random() * RANDOM_CITY.length)] })}><Dices size={16} strokeWidth={1.75} aria-hidden /></Btn></div></Field>}
          
          {cf.opening !== 'realMk' && <div className="grid grid-cols-2 gap-2" data-testid="bio-setup"><Field label="גיל"><input aria-label="גיל" inputMode="numeric" className="input" maxLength={3} placeholder="למשל 42" value={cf.age} onChange={e => setCf({ ...cf, age: e.target.value.replace(/\D/g, '') })} /></Field><Field label="עיר / אזור מגורים"><input aria-label="עיר או אזור מגורים" className="input" maxLength={40} placeholder="למשל חיפה" value={cf.city} onChange={e => setCf({ ...cf, city: e.target.value })} /></Field></div>}
          {cf.opening !== 'realMk' && <section className="rounded-2xl border border-[#38bdf8]/40 bg-[#131c31] p-3 grid gap-2.5" data-testid="bio-card" aria-label="ביוגרפיה אישית">
            <div className="flex items-center justify-between gap-2"><h3 className="font-extrabold inline-flex items-center gap-1.5"><FileText size={17} strokeWidth={1.75} className="text-sky-300" aria-hidden />ביוגרפיה אישית</h3><span className="rounded-full border border-line bg-white/5 px-2 py-0.5 text-[11px] text-tx2 whitespace-nowrap">משפיעה על היחס אליך</span></div>
            <textarea aria-label="ביוגרפיה אישית" data-testid="bio-text" className="input min-h-[88px]" maxLength={BIO.maxChars} placeholder="למשל: לוחם וקצין מילואים לשעבר מחיפה, יזם הייטק בן 27 שנכנס לפוליטיקה לשנות מבפנים..." value={cf.why} onChange={e => setCf({ ...cf, why: e.target.value })} />
            <div className="text-[11px] text-tx2 text-end num" dir="ltr" data-testid="bio-count">{cf.why.length} / {BIO.maxChars}</div>
            <div className="relative"><div className="chip-scroll" data-testid="bio-chips">{BIO.chips.map(ch => <button key={ch.label} type="button" data-testid="bio-chip" onClick={() => setCf(v => v.why.includes(ch.text) ? v : { ...v, why: `${v.why.trim() ? `${v.why.trim().replace(/[.,]+$/, '')}, ` : ''}${ch.text}`.slice(0, BIO.maxChars) })} className="shrink-0 min-h-[36px] px-3 rounded-full border border-line bg-white/5 text-[12px] font-semibold whitespace-nowrap active:scale-[.97]">+ {ch.label}</button>)}</div><span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-[#131c31] to-transparent" /></div>
            <BioPreview traits={bioTraits} />
          </section>}
          {cf.opening === 'realMk' ? <RealMkPicker rows={realRows} value={cf.personId} onPick={r => setCf({ ...cf, personId: r.id, name: r.name, partyId: r.partyId, gender: r.female ? 'f' : 'm' })} /> : <Field label="רקע" hint={gnd(C61.backgrounds[cf.background].blurb, cf.gender)}><select aria-label="רקע" className="input" value={cf.background} onChange={e => setCf({ ...cf, background: e.target.value as Background61 })}>{PICKER_BACKGROUNDS.map(b => <option key={b} value={b}>{gnd(C61.backgrounds[b].label, cf.gender)}</option>)}</select></Field>}
          {cf.opening === 'founder' && <div className="grid gap-2" data-testid="new-party-fields"><Field label="שם המפלגה החדשה"><input aria-label="שם המפלגה החדשה" data-testid="new-party-name" className="input" maxLength={BIO.partyNameMax} placeholder={cf.name.trim() ? `מפלגת ${cf.name.trim()}` : 'למשל: דרך חדשה'} value={cf.partyName} onChange={e => setCf({ ...cf, partyName: e.target.value })} /></Field><Field label="נטייה פוליטית"><select aria-label="נטייה פוליטית" data-testid="new-party-orientation" className="input" value={cf.orientation} onChange={e => setCf({ ...cf, orientation: e.target.value })}>{BIO.orientations.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select></Field></div>}
          {(cf.opening === 'backbench' || cf.opening === 'activist') && <Field label={cf.opening === 'activist' ? 'מפלגה (לא חובה)' : 'מפלגה'}><select aria-label="מפלגה" className="input" value={cf.partyId} onChange={e => setCf({ ...cf, partyId: e.target.value })}><option value="">בחרו מפלגה…</option>{actives.map(p => <option key={p.id} value={p.id}>{p.hebrewName} ({p.seats})</option>)}</select></Field>}
          {cf.opening === 'publicFigure' && <PublicFigurePicker g={g} value={ext.figId} onPick={(id, name, female, lean) => { setExt(v => ({ ...v, figId: id, figLean: lean, axes: undefined })); setCf(v => ({ ...v, name, gender: female ? 'f' : 'm' })) }} />}
          <Field label="רמת קושי" hint={`${C61.difficulty[cf.difficulty].actionsPerMonth} פעולות בחודש`}><select aria-label="רמת קושי" className="input" value={cf.difficulty} onChange={e => setCf({ ...cf, difficulty: e.target.value as Difficulty61 })}><option value="easy">קלה</option><option value="normal">רגילה</option><option value="hard">קשה</option></select></Field>
          <NewCareerExtras g={g} opening={cf.opening} difficulty={cf.difficulty} background={cf.background} partyId={cf.partyId} personId={cf.personId} figId={ext.figId} figLean={ext.figLean} axes={ext.axes} setAxes={a => setExt(v => ({ ...v, axes: a }))} scenario={ext.scenario} setScenario={s => setExt(v => ({ ...v, scenario: s }))} />
          <p className="text-[11px] text-tx2">התקופה: הכנסת ה-{g.currentKnesset} הנוכחית. העולם הנוכחי נשמר ברשימה.</p>
          <div className="flex gap-2 justify-end sticky bottom-0 bg-card py-2 -mx-1 px-1 z-10 border-t border-line"><Btn className="min-h-[48px]" onClick={() => setCOpen(false)}>ביטול</Btn>
            <Btn variant="primary" className="min-h-[48px]" data-testid="confirm-career" disabled={cf.opening === 'realMk' ? !cf.personId : cf.opening === 'publicFigure' ? !ext.figId : cf.name.trim().length < 2 || (cf.opening === 'backbench' && !cf.partyId)} onClick={async () => { await saveNow(); if (await startCareer61({ ...cf, name: cf.name.trim(), partyId: (cf.opening === 'backbench' || cf.opening === 'activist') && cf.partyId ? cf.partyId : undefined, ...(cf.opening === 'founder' ? { newParty: { ...(cf.partyName.trim() ? { name: cf.partyName.trim() } : {}), orientation: cf.orientation } } : {}), personId: cf.opening === 'realMk' ? cf.personId : undefined, publicFigureId: cf.opening === 'publicFigure' ? ext.figId : undefined, playerAxes: ext.axes, scenario: ext.scenario, bio: cf.opening === 'realMk' ? undefined : { age: cf.age || undefined, city: cf.city.trim() || undefined, why: cf.why.trim() || undefined } })) { setCOpen(false); onEnter(); go('month') } }}>התחל קריירה</Btn></div>
        </div>
      </Modal>
      <Modal open={wOpen} onClose={() => setWOpen(false)} title={`אתגר השבוע · \u2066${week}\u2069`}>
        <div className="grid gap-3 text-sm" data-testid="weekly-modal">
          <p className="text-tx2">כולם מקבלים את אותה התחלה השבוע: אותו עולם, אותה פתיחה ואותו רקע. יש {wsu.months} חודשים, ובסוף מקבלים ציון לפי התפקיד, ח"כים איתכם, אמון הציבור וחוקים שעברו.</p>
          <dl className="grid grid-cols-2 gap-2"><div className="card p-2"><dt className="text-[11px] text-tx2">פתיחה</dt><dd className="font-bold">{OPENINGS.find(o => o.id === wsu.opening)!.label}</dd></div>
            <div className="card p-2"><dt className="text-[11px] text-tx2">רקע</dt><dd className="font-bold">{C61.backgrounds[wsu.background].label}</dd></div>
            <div className="card p-2"><dt className="text-[11px] text-tx2">אורך</dt><dd className="font-bold">{wsu.months} חודשים</dd></div>
            <div className="card p-2"><dt className="text-[11px] text-tx2">השיא האישי השבוע</dt><dd className="font-bold">{bestOf(wHist, week) || '-'}</dd></div></dl>
          {wHist.length > 0 && <div><div className="text-[11px] font-bold text-tx2 mb-1">ההיסטוריה שלכם (במכשיר הזה)</div><ul className="grid gap-1 text-xs">{wHist.slice(0, 6).map((r, i) => <li key={i} className="flex justify-between gap-2 bg-white/5 rounded-lg px-2 py-1"><span>{r.week} · {r.grade}</span><b className="num">{r.score}</b></li>)}</ul></div>}
          <p className="text-[11px] text-tx2">אין לוח תוצאות עולמי: זה דורש שרת. ההיסטוריה נשמרת רק אצלכם, והציון ניתן לשיתוף.</p>
          <div className="flex gap-2 justify-end"><Btn onClick={() => setWOpen(false)}>ביטול</Btn><Btn variant="primary" className="min-h-[48px]" data-testid="weekly-start" onClick={async () => { await saveNow(); if (await startWeekly(week)) { setWOpen(false); onEnter(); go('month') } }}>התחל את האתגר</Btn></div>
        </div>
      </Modal>
      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="עולם חדש" full>
        <div className="grid gap-3 text-sm">
          <Field label="שם העולם"><input className="input" placeholder="לדוגמה: ישראל נשיאותית" value={nf.name} onChange={e => setNf({ ...nf, name: e.target.value })} /></Field>
          <div className="grid gap-2" role="radiogroup" aria-label="תרחיש">{SCENARIOS.map(s => <button key={s.id} role="radio" aria-checked={nf.scenario === s.id} onClick={() => setNf({ ...nf, scenario: s.id })} className={`text-start card p-3 ${nf.scenario === s.id ? 'border-accent' : ''}`}><b>{s.title}</b><div className="text-xs text-tx2 mt-0.5">{s.desc}</div></button>)}</div>
          <Field label="אופן משחק" hint="קריירה: מתחילים כפעיל/ה אנונימי/ת. ארכיטקט: שליטה מלאה בעולם. חופשי: צופים ומתערבים כמו עד היום."><select aria-label="אופן משחק" className="input" value={nf.mode} onChange={e => setNf({ ...nf, mode: e.target.value as NonNullable<NewGameOptions['mode']> })}><option value="free">חופשי (פיקוד על הממשלה)</option><option value="career">קריירה (מפעיל/ה עד ראש ממשלה)</option><option value="architect">ארכיטקט בלבד</option></select></Field>
          {nf.mode === 'career' && <Field label="שם הדמות שלך"><input aria-label="שם הדמות" className="input" value={nf.characterName} onChange={e => setNf({ ...nf, characterName: e.target.value })} /></Field>}
          <Field label="תוצאות התערבויות" hint="תוצאתי: העולם מגיב לשינויים לא מוסברים. חופשי: השינוי נקלט בלי תגובה."><select aria-label="תוצאות התערבויות" className="input" value={nf.consequential ? 'c' : 'f'} onChange={e => setNf({ ...nf, consequential: e.target.value === 'c' })}><option value="c">תוצאתי</option><option value="f">חופשי</option></select></Field>
          <label className="flex gap-2 text-sm"><input type="checkbox" checked={!!nf.llm} onChange={e => setNf({ ...nf, llm: e.target.checked })} />נוסח סיפורי באמצעות מודל שפה (דורש מפתח אישי בהגדרות)</label>
          <Field label="מצב דמויות" hint="אמיתי: חברי הכנסת הנוכחית (נתונים מאומתים). בדיוני: כל הדמויות והמפלגות נוצרות. מעורב: מתחיל אמיתי ומתחלף בהדרגה."><select aria-label="מצב דמויות" className="input" value={nf.rosterMode} onChange={e => setNf({ ...nf, rosterMode: e.target.value as RosterMode })}>{(Object.keys(ROSTER_LABEL) as RosterMode[]).map(k => <option key={k} value={k}>{ROSTER_LABEL[k]}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="תאריך התחלה (אופציונלי)"><input type="date" className="input" value={nf.startDate} onChange={e => setNf({ ...nf, startDate: e.target.value })} /></Field>
            <Field label="רמת קושי"><select className="input" value={nf.difficulty} onChange={e => setNf({ ...nf, difficulty: e.target.value as NewGameOptions['difficulty'] })}><option value="easy">קלה</option><option value="normal">רגילה</option><option value="hard">קשה</option></select></Field>
            <Field label="אורך תור"><select className="input" value={nf.turnLength} onChange={e => setNf({ ...nf, turnLength: e.target.value as NewGameOptions['turnLength'] })}><option value="week">שבוע</option><option value="month">חודש</option><option value="quarter">רבעון</option><option value="halfyear">חצי שנה</option></select></Field>
            <Field label="אוטונומיית דמויות" hint="אוטונומי: הדמויות פועלות לבד. מכוון: לפי הנחיותיכם. בשליטתכם: לא פועלות לבד."><select className="input" value={nf.autonomy} onChange={e => setNf({ ...nf, autonomy: e.target.value as NewGameOptions['autonomy'] })}><option value="auto">אוטונומי</option><option value="directed">מכוון</option><option value="player">בשליטת השחקן</option></select></Field></div>
          <div className="flex gap-2 justify-end sticky bottom-0 bg-card py-2 -mx-1 px-1 z-10 border-t border-line"><Btn onClick={() => setNewOpen(false)}>ביטול</Btn><Btn variant="primary" onClick={async () => { await saveNow(); setNewOpen(false); await startScenario({ ...nf, startDate: nf.startDate || undefined }); onEnter() }}>התחל עולם חדש</Btn></div>
          <p className="text-[11px] text-tx2">העולם הנוכחי נשמר ונשאר ברשימה. כל עולם עצמאי לחלוטין.</p>
        </div>
      </Modal>
      <Modal open={!!ren} onClose={() => setRen(null)} title="שינוי שם">
        {ren && <div className="grid gap-3"><input aria-label="שם חדש" className="input" value={ren.name} onChange={e => setRen({ ...ren, name: e.target.value })} /><div className="flex gap-2 justify-end"><Btn onClick={() => setRen(null)}>ביטול</Btn><Btn variant="primary" onClick={() => { if (ren.name.trim()) void renameSave(ren.id, ren.name.trim()); setRen(null) }}>שמור</Btn></div></div>}
      </Modal>
      <Modal open={info} onClose={() => setInfo(false)} title="מידע על המשחק">
        <div className="text-sm space-y-2 text-tx2"><p>סימולטור פוליטי ישראלי מבוסס עברית (RTL) עם מנוע דטרמיניסטי מקומי: כנסת של 120 חברים, מפלגות, קואליציה, חקיקה ועדות, עלילות ועולם חי.</p><p>נתוני הפתיחה הם הנחות משחק והאירועים בדיוניים; אין להתייחס אליהם כעובדות.</p><p>השמירה נעשית במכשיר שלכם (IndexedDB) ללא שרת. אפשר לייצא ולייבא קבצי JSON.</p></div>
      </Modal>
      <Confirm open={delCareer} danger yes="מחיקה" text={<>למחוק את הקריירה של <b>{g.career?.name}</b> לצמיתות? השמירה תימחק ולא ניתן יהיה לשחזר אותה.</>} onNo={() => setDelCareer(false)} onYes={() => { setDelCareer(false); void deleteCareer() }} />
      <Confirm open={!!del} danger yes="מחיקה" text="למחוק את העולם השמור לצמיתות? לא ניתן לשחזר." onNo={() => setDel(null)} onYes={() => { void removeSave(del!); setDel(null) }} />
    </div>
  )
}
