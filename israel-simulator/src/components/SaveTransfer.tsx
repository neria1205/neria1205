import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { useGame } from '../store/gameStore'
import { Btn, Confirm } from './ui'
import { previewSaveFile, type SavePreview } from '../engine/validate'

/** ASCII-only on purpose: some browsers drop a non-Latin download name and save the file as "download". Hebrew names are kept inside the file, not in its name. */
export const saveFileName = (name: string, date: string) => `israel-sim-${name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'save'}-${date}.json`

/** "ייצוא / ייבוא שמירה": export as a file (share sheet on phones when available), import with a preview + confirmation and clear errors. */
export function SaveTransfer({ onImported, size = 'default' }: { onImported?: () => void; size?: 'sm' | 'default' }) {
  const { game: g, exportJson, importJson, toast } = useGame()
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<{ text: string; info: SavePreview } | null>(null); const [err, setErr] = useState('')
  const sm = size === 'sm' ? ('sm' as const) : undefined
  const doExport = async () => {
    const text = exportJson(); const name = saveFileName(g.name, g.currentDate); const f = new File([text], name, { type: 'application/json' })
    try { const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }; if (nav.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: g.name }); toast('success', 'השמירה שותפה'); return } } catch (e) { if ((e as Error).name === 'AbortError') return }
    const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.style.display = 'none'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1500); toast('success', `הקובץ יוצא: ${name}`)
  }
  const onFile = async (f?: File) => {
    if (file.current) file.current.value = ''; if (!f) return; setErr('')
    try { const text = await f.text(); setPending({ text, info: previewSaveFile(text) }) } catch (e) { setErr((e as Error).message || 'לא ניתן לקרוא את הקובץ.') }
  }
  const doImport = async () => { const p = pending; setPending(null); if (p && await importJson(p.text)) onImported?.() }
  const i = pending?.info
  return (<>
    <Btn size={sm} onClick={() => void doExport()} data-testid="save-export"><Download size={14} aria-hidden />ייצוא שמירה</Btn>
    <Btn size={sm} onClick={() => file.current?.click()} data-testid="save-import"><Upload size={14} aria-hidden />ייבוא שמירה</Btn>
    <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="בחירת קובץ שמירה" data-testid="save-file" onChange={e => void onFile(e.target.files?.[0])} />
    {err && <p className="basis-full text-xs text-rose-300" role="alert" data-testid="save-error">{err}</p>}
    <Confirm open={!!pending} yes="ייבוא" onYes={() => void doImport()} onNo={() => setPending(null)} text={i ? <span data-testid="save-preview">לייבא את השמירה <b>{i.name}</b>?<br />תאריך במשחק: <span className="num" dir="ltr">{i.date}</span>{i.month ? <> · חודש <span className="num" dir="ltr">{i.month}</span></> : null} · <span className="num" dir="ltr">{i.kb}KB</span>{i.migrated ? <><br />הקובץ משמירה ישנה ויעודכן לגרסה הנוכחית.</> : null}<br />שמירה קיימת לא תידרס: במקרה של אותו מזהה היא תיובא כעותק.</span> : ''} />
  </>)
}
