import { resetOnboarding } from '../components/Phase1'
import { useRef, useState } from 'react'
import { Download, Trash2, Upload } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Confirm, Empty, Field, Modal, PageTitle, Prompt } from '../components/ui'
import { useEffect } from 'react'
import { settingsPick } from '../store/partyPick'
import { AUTOPAUSE_LABEL, getAutoPause, setAutoPause, type AutoPause } from '../components/TimeControls'
import { loadNarrativeSettings, saveNarrativeSettings, clearNarrativeKey } from '../narrative/store'
import { clearNarrativeMemory, DEFAULT_NARRATIVE, type NarrativeSettings } from '../narrative'
import { MODELS, testConnection } from '../narrative/api'
import type { GameSettings } from '../types'
import { buzz, hapticsOn, hapticsSupported, setHaptics } from '../utils/haptics'
import { setSfx, sfx, sfxOn, sfxSupported } from '../utils/sfx'
import { getAutosave, setAutosave, type AutosaveConfig } from '../store/persistence'


function NarrativeCard() {
  const { toast } = useGame()
  const [c, setC] = useState<NarrativeSettings>(DEFAULT_NARRATIVE); const [busy, setBusy] = useState(false); const [out, setOut] = useState('')
  useEffect(() => { void loadNarrativeSettings().then(setC) }, [])
  const save = async (p: Partial<NarrativeSettings>) => { const n = { ...c, ...p }; setC(n); await saveNarrativeSettings(n); clearNarrativeMemory() }
  const test = async () => { setBusy(true); const r = await testConnection(c); setBusy(false); setOut(`${r.ok ? '✓' : '✗'} ${r.message}`) }
  const known = MODELS.some(m => m.id === c.model); const [other, setOther] = useState(false); const isOther = other || !known
  return (
    <Card title="שכבת סיפור (מודל שפה, אופציונלי)">
      <p className="text-sm text-tx2 mb-2">המשחק פועל במלואו ללא רשת. כשהשכבה פעילה, טקסטים סיפוריים (תיאורי אירועים) מנוסחים על ידי מודל שפה; הטקסט לעולם אינו משנה את מצב המשחק. בלי מפתח – נעשה שימוש בתבניות מקומיות.</p>
      <label className="flex gap-2 text-sm mb-2"><input type="checkbox" checked={c.enabled} onChange={e => void save({ enabled: e.target.checked })} />הפעל נוסח באמצעות מודל שפה</label>
      <div className="grid gap-2">
        <Field label="מפתח API אישי" hint="נשמר רק במכשיר זה (לא בשמירות, לא בייצוא) ונשלח ישירות לספק."><input type="password" autoComplete="off" className="input" aria-label="מפתח API" value={c.apiKey} onChange={e => void save({ apiKey: e.target.value.trim() })} /></Field>
        <Field label="ספק לשיחות חיות בחדר הפגישות" hint="Claude או Gemini. בלי מפתח פעיל החדר עובד עם תגובות מקומיות דינמיות."><select className="input" aria-label="ספק" data-testid="provider-select" value={c.provider ?? (c.geminiKey && !c.apiKey ? 'gemini' : 'anthropic')} onChange={e => void save({ provider: e.target.value as 'anthropic' | 'gemini' })}><option value="anthropic">Claude (Anthropic)</option><option value="gemini">Gemini (gemini-2.5-flash)</option></select></Field>
        <Field label="מפתח Gemini API לשיחות חיות" hint="נשמר רק במכשיר זה (לא בשמירות, לא בייצוא, לא בקוד) ונשלח ישירות ל-Google."><input type="password" autoComplete="off" className="input" aria-label="מפתח Gemini API" data-testid="gemini-key" dir="ltr" value={c.geminiKey ?? ''} onChange={e => void save({ geminiKey: e.target.value.trim() })} /></Field>
        <Field label="מודל"><select className="input" aria-label="מודל" data-testid="model-select" value={isOther ? '__other' : c.model} onChange={e => { if (e.target.value === '__other') setOther(true); else { setOther(false); void save({ model: e.target.value }) } }}>{MODELS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}<option value="__other">אחר…</option></select></Field>
        {isOther && <Field label="שם מודל (טקסט חופשי)"><input className="input" dir="ltr" aria-label="שם מודל" data-testid="model-other" value={c.model} onChange={e => void save({ model: e.target.value.trim() })} /></Field>}
        <div className="flex gap-2 flex-wrap"><Btn onClick={() => void test()} disabled={busy || !c.apiKey}>בדיקת חיבור</Btn><Btn onClick={() => { void clearNarrativeKey().then(() => { setC({ ...c, apiKey: '', enabled: false }); toast('success', 'המפתח נמחק מהמכשיר') }) }}>מחק מפתח</Btn></div>
        {out && <p className="text-xs" role="status">{out}</p>}
      </div>
      <p className="text-xs text-warn border border-warn/40 rounded-lg p-2 mt-2" role="note" data-testid="byok-warning"> אבטחה: המפתח נשמר בדפדפן במכשיר זה בלבד (IndexedDB, לא בשמירות ולא בייצוא) ונשלח ישירות מהדפדפן אל Anthropic, בלי שרת ביניים. כל קוד שרץ בדף הזה, או תוסף דפדפן, יכול לקרוא אותו. השתמשו במפתח ייעודי עם מגבלת הוצאה, לא במכשיר משותף, ומחקו אותו כשסיימתם. בלי מפתח המשחק פועל במלואו עם טקסט מובנה.</p>
      <p className="text-[11px] text-tx2 mt-2">פלט מודל השפה עובר אימות סכמה (פעם שנייה אם נכשל), סינון בטיחות לאנשים אמיתיים, ומטמון מקומי. בכל כשל – חוזרים לתבנית.</p>
    </Card>
  )
}

function AutoPauseCard() {
  const [a, setA] = useState<AutoPause>(getAutoPause())
  return (
    <Card title="עצירה אוטומטית בזמן ריצה">
      <p className="text-xs text-tx2 mb-2">כשמריצים זמן ("הפעל" או "עד האירוע הבא") המשחק נעצר באחד מהמצבים הבאים:</p>
      <div className="grid gap-1.5">{(Object.keys(AUTOPAUSE_LABEL) as (keyof AutoPause)[]).map(k => <label key={k} className="flex gap-2 text-sm"><input type="checkbox" checked={a[k]} onChange={e => { const n = { ...a, [k]: e.target.checked }; setA(n); setAutoPause(n) }} />{AUTOPAUSE_LABEL[k]}</label>)}</div>
    </Card>
  )
}

export default function SettingsPage() {
  const { game: g, saves, saveNow, loadSave, removeSave, renameSave, startNew, exportJson, importJson, mutate, saveStatus, lastSavedAt, toast } = useGame()
  const [hap, setHap] = useState(hapticsOn); const [snd, setSnd] = useState(sfxOn)
  useEffect(() => { if (settingsPick.target === 'saves') { settingsPick.target = null; window.setTimeout(() => document.getElementById('saves')?.scrollIntoView({ block: 'start' }), 60) } }, [])
  const [name, setName] = useState(g.name); const [del, setDel] = useState<string | null>(null); const [ren, setRen] = useState<{ id: string; name: string } | null>(null); const [newOk, setNewOk] = useState(false)
  const [as, setAs] = useState<AutosaveConfig>(getAutosave()); const upd = (p: Partial<AutosaveConfig>) => { const n = { ...as, ...p }; setAs(n); setAutosave(n) }
  const { saveAs } = useGame(); const [sa, setSa] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const set = (patch: Partial<GameSettings>) => mutate(s => { Object.assign(s.settings, patch) }, { silent: true })
  const download = () => { const blob = new Blob([exportJson()], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `israel-sim-${g.name.replace(/\s+/g, '-')}-${g.currentDate}.json`; a.click(); URL.revokeObjectURL(a.href); toast('success', 'הקובץ יוצא') }
  const onFile = async (f?: File) => { if (!f) return; const t = await f.text(); await importJson(t); if (file.current) file.current.value = '' }
  return (<>
    <PageTitle title="שמירות והגדרות" />
    <div className="grid lg:grid-cols-2 gap-4">
      <Card title="אפקטי קול (אופציונלי)">
        <label className="flex items-center gap-3 min-h-[44px] text-sm"><input type="checkbox" className="w-5 h-5" data-testid="sfx-toggle" checked={snd} disabled={!sfxSupported()} onChange={e => { setSfx(e.target.checked); setSnd(e.target.checked); if (e.target.checked) sfx('good') }} />צלילים עדינים: פטיש בהצבעות, צליל מבזק, תופים בליל הבחירות</label>
        <p className="text-xs text-tx2 mt-1">{sfxSupported() ? 'כבוי כברירת מחדל. הצלילים מסונתזים במכשיר ללא קבצי שמע, וההעדפה נשמרת במכשיר בלבד, לא בקובץ השמירה.' : 'הדפדפן הזה לא תומך בשמע.'}</p>
      </Card>
      <Card title="משוב רטט (אופציונלי)">
        <label className="flex items-center gap-3 min-h-[44px] text-sm"><input type="checkbox" className="w-5 h-5" data-testid="haptics-toggle" checked={hap} disabled={!hapticsSupported()} onChange={e => { setHaptics(e.target.checked); setHap(e.target.checked); if (e.target.checked) buzz('good') }} />רטט קל בעת שינוי מדדים, פתיחת מהדורת סיכום והקשות על מוקד החודש</label>
        <p className="text-xs text-tx2 mt-1">{hapticsSupported() ? 'כבוי כברירת מחדל. ההעדפה נשמרת במכשיר בלבד, לא בקובץ השמירה.' : 'המכשיר או הדפדפן הזה לא תומכים ברטט.'}</p>
      </Card>
      <Card title="הדרכת פתיחה">
        <p className="text-xs text-tx2 mb-2">הכרות קצרה עם המשחק ומשימות ההתחלה. אפשר להציג אותן שוב.</p>
        <Btn onClick={() => { resetOnboarding(); toast('success', 'ההדרכה תוצג שוב בקריירה הבאה או בחודש הראשון') }} data-testid="reset-onboarding">הצג שוב את ההדרכה</Btn>
      </Card>
      <Card title="המשחק הנוכחי">
        <div className="flex gap-2 items-end"><Field label="שם השמירה"><input className="input" value={name} onChange={e => setName(e.target.value)} /></Field><Btn variant="primary" onClick={() => void saveNow(name.trim() || g.name)}>שמירה ידנית</Btn></div>
        <p className="text-xs text-tx2 mt-2" role="status">מצב: {{ saved: 'נשמר', saving: 'שומר…', unsaved: 'שינויים ממתינים לשמירה אוטומטית', error: 'שגיאת שמירה' }[saveStatus]}{lastSavedAt && ` · שמירה אחרונה ${new Date(lastSavedAt).toLocaleTimeString('he-IL')}`}. השמירה האוטומטית פועלת לאחר כל פעולה חשובה.</p>
        <div className="flex flex-wrap gap-2 mt-3"><Btn onClick={download}><Download size={14} />ייצוא JSON</Btn><Btn onClick={() => file.current?.click()}><Upload size={14} />ייבוא JSON</Btn><input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="בחירת קובץ שמירה" onChange={e => void onFile(e.target.files?.[0])} /><Btn variant="danger" onClick={() => setNewOk(true)}>משחק חדש</Btn></div>
      </Card>
      <Card title="הגדרות משחק">
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label="אורך תור"><select className="input" value={g.settings.turnLength} onChange={e => set({ turnLength: e.target.value as GameSettings['turnLength'] })}><option value="week">שבוע</option><option value="month">חודש</option><option value="quarter">רבעון</option><option value="halfyear">חצי שנה</option></select></Field>
          <Field label="רמת קושי"><select className="input" value={g.settings.difficulty} onChange={e => set({ difficulty: e.target.value as GameSettings['difficulty'] })}><option value="easy">קלה</option><option value="normal">רגילה</option><option value="hard">קשה</option></select></Field>
          <Field label="אחוז חסימה (%)"><input type="number" step="0.05" min={0} max={10} className="input" value={g.settings.threshold} onChange={e => set({ threshold: Math.max(0, Math.min(10, +e.target.value || 0)) })} /></Field>
          <Field label="זרע אקראי (קבוע לשחזור)"><input readOnly className="input num" value={g.seed} /></Field></div>
        <label className="flex gap-2 text-sm mt-3"><input type="checkbox" checked={g.settings.omnipotent} onChange={e => set({ omnipotent: e.target.checked })} />מצב כל-יכול (עקיפת כללים רגילים)</label>
        <label className="flex gap-2 text-sm mt-1"><input type="checkbox" checked={g.settings.simulateOverrides} onChange={e => set({ simulateOverrides: e.target.checked })} />דמה השלכות של פעולות במאי</label>
      </Card>
      <AutoPauseCard />
      <NarrativeCard />
      <Card title="שמירה אוטומטית וגיבויים">
        <div className="grid gap-2 text-sm">
          <label className="flex gap-2"><input type="checkbox" checked={as.enabled} onChange={e => upd({ enabled: e.target.checked })} />שמירה אוטומטית פעילה</label>
          <Field label="תדירות (השהיה אחרי שינוי)"><select className="input" value={as.delayMs} onChange={e => upd({ delayMs: +e.target.value })}><option value={500}>מיידית (חצי שנייה)</option><option value={5000}>5 שניות</option><option value={30000}>30 שניות</option><option value={120000}>2 דקות</option></select></Field>
          <Field label="מספר גיבויים אוטומטיים מתגלגלים"><select className="input" value={as.backups} onChange={e => upd({ backups: +e.target.value })}><option value={0}>ללא</option><option value={1}>1</option><option value={3}>3</option><option value={5}>5</option><option value={10}>10</option></select></Field>
          <label className="flex gap-2"><input type="checkbox" checked={as.beforeElection} onChange={e => upd({ beforeElection: e.target.checked })} />גיבוי לפני בחירות</label>
          <label className="flex gap-2"><input type="checkbox" checked={as.beforeMajorEvent} onChange={e => upd({ beforeMajorEvent: e.target.checked })} />גיבוי לפני אירוע מרכזי</label>
          <label className="flex gap-2"><input type="checkbox" checked={as.beforeIntervention} onChange={e => upd({ beforeIntervention: e.target.checked })} />גיבוי לפני התערבות כל-יכול גדולה</label>
          <div className="flex gap-2 items-end"><Field label="שמירה בשם חדש (עולם נפרד)"><input className="input" value={sa} onChange={e => setSa(e.target.value)} placeholder="שם לעולם החדש" /></Field><Btn onClick={() => { void saveAs(sa); setSa('') }}>שמור בשם</Btn></div>
        </div></Card>
      <Card id="saves" title="שמירות שמורות" className="lg:col-span-2">
        {saves.length === 0 ? <Empty>אין שמירות.</Empty> : <ul className="divide-y divide-line">{saves.map(s => (
          <li key={s.id} className="py-2 flex flex-wrap items-center gap-2 text-sm"><b className="flex-1 min-w-32">{s.name}</b>{s.id === g.id && <Badge tone="ok">פעיל</Badge>}<span className="text-tx2 text-xs">{s.date} · תור {s.turn} · {new Date(s.updatedAt).toLocaleString('he-IL')}</span>
            <Btn size="sm" onClick={() => void loadSave(s.id)}>טעינה</Btn><Btn size="sm" onClick={() => setRen({ id: s.id, name: s.name })}>שינוי שם</Btn><Btn size="sm" variant="danger" aria-label="מחיקה" onClick={() => setDel(s.id)}><Trash2 size={13} /></Btn></li>))}</ul>}
      </Card>
      <Card title="על הנתונים והאינטגרציות" className="lg:col-span-2"><ul className="text-sm text-tx2 space-y-1.5 list-disc ps-5">
        <li>נתוני הפתיחה (מנדטים, מנהיגים, עמדות, מדדים) הם <b className="text-tx">הנחות משחק</b> הניתנות לעריכה – לא תוצאות בחירות מאומתות. יש לאמת מול מקורות אמינים לפני שימוש כעובדה.</li>
        <li>אירועים, כותרות, כלי תקשורת ודמויות "פיקטיביות" הם בדיוניים ואינם חדשות או עובדות אמיתיות.</li>
        <li>מדדי הסימולציה (0–100) אינם סטטיסטיקה רשמית. הסמלים הם מציינים-מיקום ולא לוגואים רשמיים.</li>
        <li>מנוע הסימולציה דטרמיניסטי ומקומי (זרע אקראי שמור). שילוב מודל שפה לטקסט ופרשנות פקודות: <Badge tone="mute">אופציונלי – ראו כרטיס "שכבת סיפור"</Badge> – עובד עם מפתח אישי שמוזן בהגדרות (ראו האזהרה בכרטיס).</li></ul></Card>
    </div>
    <Prompt open={!!ren} title="שינוי שם שמירה" label="שם חדש" initial={ren?.name} onCancel={() => setRen(null)} onSubmit={n => { const id = ren!.id; setRen(null); void renameSave(id, n) }} />
    <Confirm open={!!del} danger yes="מחיקה" text="למחוק את השמירה לצמיתות?" onNo={() => setDel(null)} onYes={() => { void removeSave(del!); setDel(null) }} />
    <Modal open={newOk} onClose={() => setNewOk(false)} title="משחק חדש">
      <p className="text-sm mb-3">המשחק הנוכחי נשמר ונשאר ברשימת השמירות. איך להתחיל?</p>
      <div className="flex flex-col gap-2">
        <Btn variant="primary" onClick={async () => { await saveNow(); setNewOk(false); await startNew(undefined, 'gov38') }}>עם הממשלה ה-38 (ברירת מחדל)</Btn>
        <Btn onClick={async () => { await saveNow(); setNewOk(false); await startNew(undefined, 'blank') }}>משחק ריק – מתחילים מהבחירות</Btn>
        <Btn onClick={() => setNewOk(false)}>ביטול</Btn></div>
    </Modal>
  </>)
}
