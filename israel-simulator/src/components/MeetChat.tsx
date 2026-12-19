import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Btn } from './ui'
import { talk } from '../ai/talk'

/** Free conversation inside a meeting: the MK answers by needs, character and ideology (template or the player's own LLM). Never changes game state. */
export function MeetChat({ id, meeting }: { id: string; meeting: { intent: string; outcome: string } }) {
  const { game: g } = useGame(); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('')
  const turns = (g.ai?.convos[id]?.turns ?? []).slice(-6)
  const send = async () => { if (busy || !text.trim()) return; setBusy(true); setErr(''); const r = await talk(id, text, meeting); if (r.ok) setText(''); else setErr(r.reason); setBusy(false) }
  return (
    <div className="grid gap-1.5" data-testid="meet-chat">
      <h4 className="text-xs font-bold text-tx2">השיחה בפגישה</h4>
      <div className="grid gap-1.5" role="log" aria-live="polite">
        {turns.length === 0 && <p className="text-xs text-tx2">אפשר להמשיך לדבר איתו/ה. הדמות לא מבצעת פעולות, והבטחה שתכתבו (&quot;אני מבטיח…&quot;) נרשמת בספר ההבטחות.</p>}
        {turns.map((t, i) => <div key={i} className={`max-w-[90%] rounded-xl px-3 py-2 text-sm ${t.role === 'player' ? 'bg-accent/15 me-auto' : 'bg-bg2 border border-line ms-auto'}`} data-role={t.role}>{t.text}</div>)}
        {busy && <div className="text-xs text-tx2">הדמות חושבת…</div>}
      </div>
      {err && <div className="text-xs text-warn" role="alert">{err}</div>}
      <form className="flex gap-2" onSubmit={e => { e.preventDefault(); void send() }}>
        <textarea className="input flex-1 min-h-[48px]" rows={2} maxLength={200} dir="auto" aria-label="המשך השיחה" data-testid="meet-chat-input" placeholder="מה אומרים עכשיו?" value={text} onChange={e => setText(e.target.value)} />
        <Btn type="submit" variant="primary" className="min-h-[48px] px-4" disabled={busy || !text.trim()}>שלח</Btn>
      </form>
    </div>)
}
