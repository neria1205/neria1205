import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Field, Modal } from './ui'
import { inCoalition, majorityInfo } from '../engine/coalition'
import { partyRoster, sortMksByListPosition, setRebel, submitNoConfidence, tallyNoConfidence } from '../engine/members'
import { constructiveNoConfidence, constructiveStatus, dissolutionTally, dissolveKnesset, willingCoalition } from '../engine/govchange'
import { isSittingMk } from '../engine/knesset61'
import { leaderOf } from '../engine/dirElection'
import { Gavel, Landmark } from 'lucide-react'
import { go } from '../utils/useRoute'

/** Mark individual coalition MKs as rebels (stay in faction, do not back the government). */
export function RebelsCard() {
  const { game: g, mutate } = useGame()
  const parties = g.parties.filter(p => p.seats > 0 && inCoalition(g, p.id))
  const [pid, setPid] = useState('')
  const sel = parties.find(p => p.id === pid) ?? parties[0]
  const m = majorityInfo(g)
  if (!sel) return <Card title="חברי כנסת מורדים"><p className="text-sm text-tx2">אין מפלגות בקואליציה.</p></Card>
  const bound = (id: string) => g.government.primeMinisterId === id || g.government.ministries.some(x => x.active && (x.ministerId === id || x.deputyIds.includes(id)))
  const all = g.members.filter(x => x.rebel && x.status === 'active' && inCoalition(g, x.currentPartyId))
  return (
    <Card title="חברי כנסת מורדים" actions={<Badge tone={m.reliable >= 61 ? 'ok' : 'bad'}>תמיכה אמינה {m.reliable}</Badge>}>
      <p className="text-xs text-tx2 mb-3">חבר כנסת מורד נשאר בסיעה אך אינו תומך בממשלה (מצביע נגד או נמנע). הוא מוריד את התמיכה האמינה ואת אחדות הסיעה, ואינו משנה את מספר המנדטים "על הנייר". שרים אינם יכולים למרוד – אחריות קולקטיבית.</p>
      {all.length > 0 && <div className="flex flex-wrap gap-1.5 mb-3" aria-label="מורדים מסומנים">{all.map(x => <Badge key={x.id} tone="bad">{x.fullName} · {g.parties.find(p => p.id === x.currentPartyId)?.shortName}</Badge>)}</div>}
      <Field label="מפלגה בקואליציה"><select aria-label="מפלגה למרידה" className="input" value={sel.id} onChange={e => setPid(e.target.value)}>{parties.map(p => <option key={p.id} value={p.id}>{p.hebrewName} ({p.seats})</option>)}</select></Field>
      <ul className="divide-y divide-line mt-2 max-h-80 overflow-y-auto">{sortMksByListPosition(partyRoster(g, sel.id), sel.id).map(x => (
        <li key={x.id} className="flex items-center gap-2 py-2"><span className="flex-1 min-w-0 truncate text-sm">{x.fullName}{bound(x.id) && <span className="text-xs text-tx2"> · שר/ה</span>}</span>
          <Btn size="sm" variant={x.rebel ? 'primary' : 'default'} disabled={!x.rebel && bound(x.id)} aria-label={`${x.rebel ? 'ביטול מרידה' : 'סימון כמורד/ת'} ${x.fullName}`}
            onClick={() => mutate(s => { setRebel(s, x.id, !x.rebel); return x.rebel ? 'חזר/ה לתמוך בממשלה' : 'סומן/ה כמורד/ת' })}>{x.rebel ? 'מורד/ת ✓' : 'סימון כמורד/ת'}</Btn></li>))}</ul>
      <GovChangeCard />
    </Card>)
}

/** the two real ways to end a government: constructive no-confidence (alternative PM, no elections) and the Knesset dissolution bill (elections) */
export function GovChangeCard() {
  const { game: g, mutate } = useGame()
  const [votingFor, setVotingFor] = useState<string[] | null>(null)
  const [ask, setAsk] = useState(false)
  const others = g.parties.filter(p => p.seats > 0 && !inCoalition(g, p.id))
  const defaults = g.parties.filter(p => p.seats > 0 && !inCoalition(g, p.id) && !g.government.externalSupportPartyIds.includes(p.id)).map(p => p.id)
  const vf = votingFor ?? defaults
  const tally = tallyNoConfidence(g, vf.filter(id => !g.government.coalitionPartyIds.includes(id))); const dis = dissolutionTally(g, vf); const willing = willingCoalition(g)
  const [alt, setAlt] = useState(''); const altId = vf.includes(alt) && !g.government.coalitionPartyIds.includes(alt) ? alt : (others.find(p => vf.includes(p.id))?.id ?? '')
  if (g.phase !== 'simulation') return null
  const cs = constructiveStatus(g, vf, altId); const mineP = g.career?.partyId
  const allowed = !!g.architect?.active || !g.career || (isSittingMk(g) && !!mineP && !inCoalition(g, mineP))
  if (!allowed) return <p className="mt-4 pt-3 border-t border-line text-xs text-tx2" data-testid="gov-change-locked">הפלת הממשלה פתוחה רק לחברי כנסת באופוזיציה.</p>
  return (
      <div className="mt-4 pt-3 border-t border-line grid gap-3" data-testid="gov-change">
        <p className="text-xs text-tx2">שתי דרכים שונות לסיים ממשלה. בחרו אילו מפלגות מחוץ לקואליציה מצטרפות (המורדים המסומנים מצביעים בעד).</p>
        <div className="flex flex-wrap gap-1.5">{others.map(p => <label key={p.id} className={`flex items-center gap-1.5 text-xs px-2.5 min-h-[44px] rounded-lg border tap ${vf.includes(p.id) ? 'border-accent bg-accent/10' : 'border-line'}`}>
          <input type="checkbox" checked={vf.includes(p.id)} onChange={e => setVotingFor(e.target.checked ? [...vf, p.id] : vf.filter(x => x !== p.id))} />{p.shortName} <span className="num text-tx2">{p.seats}</span></label>)}</div>
        <section className="rounded-xl border border-line p-3 grid gap-2" data-testid="constructive-card">
          <h4 className="font-bold text-sm flex items-center gap-2"><Landmark size={16} strokeWidth={1.75} aria-hidden />הצבעת אי-אמון קונסטרוקטיבית</h4>
          <p className="text-xs text-tx2">נדרש מועמד חלופי לראשות הממשלה ותמיכה של 61 ח"כים לפחות. מציעים ראש ממשלה חלופי וקואליציה מוכנה של 61. אם ההצעה עוברת, הממשלה החלופית מושבעת ישר, בלי בחירות.</p>
          <label className="grid gap-1 text-xs text-tx2">ראש הממשלה החלופי (ראש מפלגה)<select className="input" value={altId} onChange={e => setAlt(e.target.value)} data-testid="alt-pm">{others.filter(p => vf.includes(p.id)).map(p => <option key={p.id} value={p.id}>{p.hebrewName} · {leaderOf(g, p).name}</option>)}</select></label>
          <div className="flex items-center gap-2 flex-wrap"><bdi dir="ltr" className="num font-extrabold text-lg inline-block" data-testid="nc-for">{cs.for}/61</bdi><Badge tone={cs.ok ? 'ok' : 'warn'}>{cs.ok ? 'הקואליציה החלופית מוכנה' : cs.reason}</Badge>
            <Btn variant="danger" className="min-h-[44px]" disabled={!cs.ok} data-testid="constructive-go" onClick={() => { if (mutate(s => { constructiveNoConfidence(s, vf, altId); return 'ממשלה חלופית הושבעה בלי בחירות' })) go('coalition') }}>הצבעת אי-אמון קונסטרוקטיבית</Btn></div>
          {!cs.ok && cs.hasAlt && <Btn size="sm" className="min-h-[44px]" onClick={() => setAsk(true)}>הגשה בכל זאת (תיכשל)</Btn>}</section>
        <section className="rounded-xl border border-line p-3 grid gap-2" data-testid="dissolve-card">
          <h4 className="font-bold text-sm flex items-center gap-2"><Gavel size={16} strokeWidth={1.75} aria-hidden />חוק לפיזור הכנסת והקדמת בחירות</h4>
          <p className="text-xs text-tx2">דורש רוב מוחלט של 61 ח"כים בקריאה האחרונה. הצעת חוק שעוברת ברוב של 61 ומפזרת את הכנסת: נפתח קמפיין בחירות, בלי ממשלה חלופית. מפלגות קואליציה מסויגות או מאיימות עשויות להצטרף.</p>
          {willing.length > 0 && <div className="flex flex-wrap gap-1.5">{willing.map(id => { const p = g.parties.find(x => x.id === id)!; const on = vf.includes(id); return <button key={id} type="button" className={`min-h-[44px] px-3 rounded-lg border text-xs ${on ? 'border-amber-400 bg-amber-400/10 text-amber-200' : 'border-line text-tx2'}`} aria-pressed={on} onClick={() => setVotingFor(on ? vf.filter(x => x !== id) : [...vf, id])}>{p.shortName} (קואליציה) <span className="num">{p.seats}</span></button> })}</div>}
          <div className="flex items-center gap-2 flex-wrap"><bdi dir="ltr" className="num font-extrabold text-lg inline-block" data-testid="dis-for">{dis.for}/61</bdi><Badge tone={dis.passes ? 'ok' : 'warn'}>{dis.passes ? 'יש רוב לפיזור' : `חסרים ${61 - dis.for} קולות`}</Badge>
            <Btn variant="danger" className="min-h-[44px]" disabled={!dis.passes} data-testid="dissolve-go" onClick={() => { if (mutate(s => { dissolveKnesset(s, vf); return 'הכנסת פוזרה – נפתח קמפיין בחירות' })) go('elections') }}>הצעת חוק פיזור הכנסת</Btn></div></section>
        <Modal open={ask} onClose={() => setAsk(false)} title="הגשת הצעת אי-אמון">
          <p className="text-sm mb-3">ההצעה צפויה להיכשל ({tally.for} מתוך 61). המורדים ישלמו מחיר באחדות הסיעה.</p>
          <div className="flex flex-col gap-2"><Btn variant="danger" onClick={() => { setAsk(false); mutate(s => { submitNoConfidence(s, vf.filter(id => !s.government.coalitionPartyIds.includes(id))); return 'הצעת האי-אמון נכשלה' }) }}>הגשה בכל זאת</Btn><Btn onClick={() => setAsk(false)}>ביטול</Btn></div>
        </Modal>
      </div>  )
}
