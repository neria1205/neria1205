import { ROSTER_LABEL, type RosterMode } from '../engine/roster'
import { DISCLAIMER } from '../utils/disclaimer'
import { useRef, useState } from 'react'
import { Download, FolderOpen, Info, Play, Plus, Settings, Trash2, Upload, Copy, Pencil } from 'lucide-react'
import { useGame, type NewGameOptions } from '../store/gameStore'
import { Badge, Btn, Card, Confirm, Empty, Field, Modal } from '../components/ui'
import { formatDate } from '../utils/misc'
import { majorityInfo } from '../engine/coalition'
import { go } from '../utils/useRoute'
import { hemicycle } from '../engine/seats'
import { BACKGROUNDS, C61, OPENINGS } from '../engine/career61'
import type { Background61, Difficulty61, Opening61 } from '../types'

function Hemi61() {
  const pts = hemicycle(120, 300, 150).sort((a, b) => a.angle - b.angle)
  return (
    <svg viewBox="-8 -8 316 166" className="w-full max-w-[340px] mx-auto" role="img" aria-label="120 מושבים בכנסת, 61 נדרשים לרוב" data-testid="hemi61">
      {pts.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={5} fill={i < 61 ? '#f5c451' : '#2a3a57'} />)}
      <text x="150" y="132" textAnchor="middle" fontSize="34" fontWeight="900" fill="#fff" direction="ltr" style={{ unicodeBidi: 'bidi-override' }}>61 / 120</text>
    </svg>)
}

const SCENARIOS: { id: NewGameOptions['scenario']; title: string; desc: string }[] = [
  { id: 'gov38', title: 'הממשלה ה-38', desc: 'התחלה מהירה: ממשלה פעילה לפי המצב ב-2026, כולל כל התיקים והסיעות.' },
  { id: 'blank', title: 'בחירות ריקות', desc: 'כנסת ה-26 לפני הרכבת ממשלה: מגדירים תוצאות, מרכיבים קואליציה ומתחילים.' },
  { id: 'unity', title: 'ממשלת אחדות לאומית', desc: 'ממשלה רחבה סביב המרכז, כנקודת פתיחה לתסריטי אחדות.' },
]
const fmt = (iso: string) => new Date(iso).toLocaleString('he-IL', { dateStyle: 'medium', timeStyle: 'short' })

export default function Home({ onEnter }: { onEnter: () => void }) {
  const { game: g, saves, loadSave, removeSave, renameSave, duplicate, exportById, importJson, startScenario, saveNow, saveStatus, lastSavedAt } = useGame()
  const [newOpen, setNewOpen] = useState(false); const [info, setInfo] = useState(false); const [del, setDel] = useState<string | null>(null)
  const [ren, setRen] = useState<{ id: string; name: string } | null>(null); const [showBackups, setShowBackups] = useState(false)
  const [nf, setNf] = useState<NewGameOptions & { name: string }>({ name: '', scenario: 'gov38', startDate: '', difficulty: 'normal', turnLength: 'month', autonomy: 'auto', rosterMode: 'real', mode: 'free', characterName: '', consequential: true, llm: false })
  const [cOpen, setCOpen] = useState(false); const [terms, setTerms] = useState(false)
  const [cf, setCf] = useState<{ name: string; opening: Opening61; background: Background61; difficulty: Difficulty61; partyId: string }>({ name: '', opening: 'backbench', background: 'law', difficulty: 'normal', partyId: '' })
  const startCareer61 = useGame(s => s.startCareer61); const enterArchitect = useGame(s => s.enterArchitect)
  const actives = g.parties.filter(p => p.seats > 0 && p.kind !== 'faction').sort((a, b) => b.seats - a.seats)
  const file = useRef<HTMLInputElement>(null); const list = useRef<HTMLDivElement>(null)
  const pm = g.politicians.find(p => p.id === g.government.primeMinisterId)
  const mi = majorityInfo(g); const co = g.government.coalitionPartyIds.map(id => g.parties.find(p => p.id === id)?.shortName).filter(Boolean)
  const situation = g.phase === 'simulation' ? `${mi.minority ? 'ממשלת מיעוט' : 'ממשלה עם רוב'} · ${mi.paper} מנדטים${g.storylines.some(s => s.status === 'active') ? ` · ${g.storylines.filter(s => s.status === 'active').length} עלילות פעילות` : ''}` : { election: 'הגדרת בחירות', campaign: 'קמפיין בחירות', formation: 'הרכבת ממשלה', simulation: '' }[g.phase]
  const worlds = saves.filter(s => s.kind === 'save' || !s.kind); const backups = saves.filter(s => s.kind === 'backup')
  const download = async (id: string, name: string) => { const t = await exportById(id); if (!t) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'application/json' })); a.download = `israel-sim-${name.replace(/\s+/g, '-')}.json`; a.click(); URL.revokeObjectURL(a.href) }
  const enter = (fn?: () => void | Promise<unknown>) => async () => { await fn?.(); onEnter() }
  return (
    <div className="h-full overflow-y-auto" style={{ background: 'radial-gradient(1200px 600px at 80% -10%, #1b2c4a 0%, #0b1220 55%, #070b14 100%)' }}>
      <div className="max-w-3xl mx-auto px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] grid gap-4">
        <header className="pt-4">
          <div className="text-[11px] tracking-[.25em] text-[#d6b25e] font-bold">THE POLITICAL SIMULATOR</div>
          <h1 className="text-4xl sm:text-5xl font-black mt-1 flex items-center gap-2">ישראל <span aria-hidden className="text-3xl">🇮🇱</span></h1>
          <p className="text-tx2 text-sm mt-1">סימולטור פוליטי חי: אתם האדריכלים, והעולם מגיב.</p>
        </header>

        <section className="card p-4 border-amber-400/60 grid gap-3 relative overflow-hidden" aria-label="התחלת קריירה"><div aria-hidden className="absolute top-0 inset-x-0 h-1 bg-gradient-to-l from-amber-400 via-sky-400 to-blue-600" />
          <Hemi61 />
          <p className="text-center text-sm text-tx2">אספו 61 ח"כים. בנו קריירה פוליטית חודש אחרי חודש.</p>
          <button className="btn btn-primary w-full min-h-[60px] text-xl font-black" data-testid="start-career" disabled={!terms} onClick={() => setCOpen(true)}><Play size={22} />להתחיל קריירה</button>
          <label className="flex gap-2 text-xs text-tx2 items-start"><input type="checkbox" aria-label="אישור תנאים" checked={terms} onChange={e => setTerms(e.target.checked)} className="mt-0.5" />אני מבין/ה שהמשחק סאטירי ובדיוני, ושכל מה שהדמויות עושות ואומרות בו אינו מייצג את האנשים האמיתיים.</label>
          <p className="text-[11px] text-tx2 text-center" data-testid="disclaimer-top">{DISCLAIMER}</p>
          <div className="grid grid-cols-2 gap-2">
            <Btn onClick={onEnter}>המשך</Btn>
            <Btn onClick={() => list.current?.scrollIntoView({ behavior: 'smooth' })}>קריירות שמורות</Btn>
            <Btn disabled title="יגיע בשלב 61-E">אתגר שבועי · בקרוב</Btn>
            <Btn disabled title="יגיע בשלב 61-E">עם חברים · בקרוב</Btn>
            <Btn className="col-span-2" onClick={() => { enterArchitect(); onEnter(); go('architect') }}>ארכיטקט / ארגז חול</Btn>
          </div>
        </section>

        <section className="card p-4 border-[#d6b25e]/40 grid gap-3 relative overflow-hidden" aria-label="המשך משחק"><div aria-hidden className="absolute top-0 inset-x-0 h-1 bg-gradient-to-l from-amber-400 via-sky-400 to-blue-600" />
          <div className="flex items-start justify-between gap-2 flex-wrap"><div><div className="text-xs text-tx2">המשך משחק</div><h2 className="text-xl font-extrabold leading-tight">{g.name}</h2></div>
            <Badge tone={saveStatus === 'saved' ? 'ok' : saveStatus === 'error' ? 'bad' : 'warn'}>{{ saved: 'נשמר', saving: 'שומר…', unsaved: 'שינויים ממתינים', error: 'שגיאת שמירה' }[saveStatus]}</Badge></div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
            <div><dt className="text-[11px] text-tx2">תרחיש</dt><dd className="font-semibold">{g.scenario ?? '—'}</dd></div>
            <div><dt className="text-[11px] text-tx2">תאריך במשחק</dt><dd className="font-semibold">{formatDate(g.currentDate)}</dd></div>
            <div><dt className="text-[11px] text-tx2">ראש הממשלה</dt><dd className="font-semibold">{pm?.name ?? 'טרם נבחר'}</dd></div>
            <div><dt className="text-[11px] text-tx2">שמירה אחרונה</dt><dd className="font-semibold">{lastSavedAt ? fmt(lastSavedAt) : saves.find(s => s.id === g.id) ? fmt(saves.find(s => s.id === g.id)!.updatedAt) : '—'}</dd></div>
            <div className="col-span-2"><dt className="text-[11px] text-tx2">הממשלה</dt><dd className="font-semibold">{co.length ? co.join(' · ') : '—'}</dd></div>
            <div className="col-span-2"><dt className="text-[11px] text-tx2">מצב פוליטי</dt><dd className="font-semibold">{situation}</dd>{g.phase === 'simulation' && <div className="mt-1.5" dir="ltr"><div className="relative h-2.5 rounded-full bg-slate-800 overflow-hidden"><div className="h-full bg-gradient-to-r from-sky-400 to-blue-600" style={{ width: `${(mi.paper / 120) * 100}%` }} /><div className="absolute inset-y-0 w-0.5 bg-white" style={{ left: `${(61 / 120) * 100}%` }} /></div><div className="text-[10px] text-tx2 mt-0.5 text-center" dir="rtl">{mi.paper}/120 · קו הרוב 61</div></div>}</div>
          </dl>
          <button className="btn btn-primary w-full min-h-[56px] text-lg font-extrabold" onClick={onEnter}><Play size={20} />המשך משחק</button>
        </section>

        <div className="grid grid-cols-2 gap-2.5">
          {([[Plus, 'משחק חדש', 'בחר תרחיש', () => setNewOpen(true), true], [FolderOpen, 'טעינת משחק', `עולמות שמורים (${worlds.length})`, () => list.current?.scrollIntoView({ behavior: 'smooth' }), false], [Settings, 'הגדרות ושמירה', 'ייבוא, ייצוא ואוטונומיה', () => { onEnter(); go('settings') }, false], [Info, 'מידע על המשחק', 'חוקים ומדריך מהיר', () => setInfo(true), false]] as const).map(([Ic, t, sub, fn, hl]) => (
            <button key={t} onClick={fn} className={`card min-h-[72px] p-3 flex items-center gap-3 text-start active:scale-[.98] transition ${hl ? 'border-amber-400/70 bg-amber-400/5' : ''}`}>
              <span className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 border ${hl ? 'bg-amber-400/15 border-amber-400/40 text-amber-300' : 'bg-sky-500/10 border-sky-500/30 text-sky-300'}`}><Ic size={20} /></span>
              <span className="min-w-0"><span className="block text-sm font-bold">{t}</span><span className="block text-[11px] text-tx2 truncate">{sub}</span></span></button>))}
        </div>

        <div ref={list} className="grid gap-2 scroll-mt-4">
          <div className="flex items-center justify-between gap-2"><h2 className="font-bold">עולמות שמורים ({worlds.length})</h2>
            <div className="flex gap-2"><Btn size="sm" onClick={() => file.current?.click()}><Upload size={14} />ייבוא</Btn><Btn size="sm" onClick={() => void saveNow()}>שמור עכשיו</Btn></div>
            <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="בחירת קובץ שמירה" onChange={async e => { const f = e.target.files?.[0]; if (f) { if (await importJson(await f.text())) onEnter() } if (file.current) file.current.value = '' }} /></div>
          {worlds.length === 0 && <Card><Empty>אין עדיין שמירות. המשחק הנוכחי יישמר אוטומטית.</Empty></Card>}
          {worlds.map(s => (
            <article key={s.id} className={`card p-3 grid gap-2 ${s.id === g.id ? 'border-accent/60' : ''}`}>
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="font-bold truncate">{s.name}</h3><div className="text-[11px] text-tx2">{s.scenario ?? '—'} · {s.date} · תור {s.turn}</div></div>{s.id === g.id ? <Badge tone="ok">פעיל</Badge> : <Badge tone="mute">שמור</Badge>}</div>
              <div className="text-xs text-tx2">ראש הממשלה: <b className="text-tx">{s.pm ?? '—'}</b>{s.career ? <> · קריירה: {s.career}</> : null}{s.government ? <> · {s.government}</> : null}</div>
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
      </div>

      <Modal open={cOpen} onClose={() => setCOpen(false)} title="קריירה חדשה" full>
        <div className="grid gap-3 text-sm">
          <Field label="שם הדמות שלך"><input aria-label="שם הדמות שלך" className="input" value={cf.name} onChange={e => setCf({ ...cf, name: e.target.value })} /></Field>
          <div className="grid gap-2" role="radiogroup" aria-label="פתיחה">{OPENINGS.map(o => <button key={o.id} role="radio" aria-checked={cf.opening === o.id} onClick={() => setCf({ ...cf, opening: o.id })} className={`text-start card p-3 min-h-[56px] ${cf.opening === o.id ? 'border-accent bg-accent/10' : ''}`}><b>{o.label}</b><span className="block text-[11px] text-tx2">{o.blurb}</span></button>)}</div>
          <Field label="רקע" hint={C61.backgrounds[cf.background].blurb}><select aria-label="רקע" className="input" value={cf.background} onChange={e => setCf({ ...cf, background: e.target.value as Background61 })}>{BACKGROUNDS.map(b => <option key={b} value={b}>{C61.backgrounds[b].label}</option>)}</select></Field>
          {cf.opening === 'backbench' && <Field label="מפלגה"><select aria-label="מפלגה" className="input" value={cf.partyId} onChange={e => setCf({ ...cf, partyId: e.target.value })}><option value="">בחרו מפלגה…</option>{actives.map(p => <option key={p.id} value={p.id}>{p.hebrewName} ({p.seats})</option>)}</select></Field>}
          <Field label="רמת קושי" hint={`${C61.difficulty[cf.difficulty].actionsPerMonth} פעולות בחודש`}><select aria-label="רמת קושי" className="input" value={cf.difficulty} onChange={e => setCf({ ...cf, difficulty: e.target.value as Difficulty61 })}><option value="easy">קלה</option><option value="normal">רגילה</option><option value="hard">קשה</option></select></Field>
          <p className="text-[11px] text-tx2">התקופה: הכנסת ה-{g.currentKnesset} הנוכחית. העולם הנוכחי נשמר ברשימה.</p>
          <div className="flex gap-2 justify-end sticky bottom-0 bg-card py-2"><Btn onClick={() => setCOpen(false)}>ביטול</Btn>
            <Btn variant="primary" className="min-h-[48px]" data-testid="confirm-career" disabled={cf.name.trim().length < 2 || (cf.opening === 'backbench' && !cf.partyId)} onClick={async () => { await saveNow(); if (await startCareer61({ ...cf, name: cf.name.trim(), partyId: cf.opening === 'backbench' ? cf.partyId : undefined })) { setCOpen(false); onEnter(); go('month') } }}>התחל</Btn></div>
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
          <div className="flex gap-2 justify-end sticky bottom-0 bg-card py-2"><Btn onClick={() => setNewOpen(false)}>ביטול</Btn><Btn variant="primary" onClick={async () => { await saveNow(); setNewOpen(false); await startScenario({ ...nf, startDate: nf.startDate || undefined }); onEnter() }}>התחל עולם חדש</Btn></div>
          <p className="text-[11px] text-tx2">העולם הנוכחי נשמר ונשאר ברשימה. כל עולם עצמאי לחלוטין.</p>
        </div>
      </Modal>
      <p className="text-[11px] text-tx2 text-center mt-4 px-3" data-testid="disclaimer">{DISCLAIMER}</p>
      <Modal open={!!ren} onClose={() => setRen(null)} title="שינוי שם">
        {ren && <div className="grid gap-3"><input aria-label="שם חדש" className="input" value={ren.name} onChange={e => setRen({ ...ren, name: e.target.value })} /><div className="flex gap-2 justify-end"><Btn onClick={() => setRen(null)}>ביטול</Btn><Btn variant="primary" onClick={() => { if (ren.name.trim()) void renameSave(ren.id, ren.name.trim()); setRen(null) }}>שמור</Btn></div></div>}
      </Modal>
      <Modal open={info} onClose={() => setInfo(false)} title="מידע על המשחק">
        <div className="text-sm space-y-2 text-tx2"><p>סימולטור פוליטי ישראלי מבוסס עברית (RTL) עם מנוע דטרמיניסטי מקומי: כנסת של 120 חברים, מפלגות, קואליציה, חקיקה ועדות, עלילות ועולם חי.</p><p>נתוני הפתיחה הם הנחות משחק והאירועים בדיוניים; אין להתייחס אליהם כעובדות.</p><p>השמירה נעשית במכשיר שלכם (IndexedDB) ללא שרת. אפשר לייצא ולייבא קבצי JSON.</p></div>
      </Modal>
      <Confirm open={!!del} danger yes="מחיקה" text="למחוק את העולם השמור לצמיתות? לא ניתן לשחזר." onNo={() => setDel(null)} onYes={() => { void removeSave(del!); setDel(null) }} />
    </div>
  )
}
