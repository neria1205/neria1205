import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Field, Modal } from './ui'
import { inCoalition, majorityInfo } from '../engine/coalition'
import { formAlternativeGovernment, partyRoster, sortMksByListPosition, setRebel, submitNoConfidence, tallyNoConfidence } from '../engine/members'
import { startCollapseCampaign } from '../engine/campaign'
import { go } from '../utils/useRoute'

/** Mark individual coalition MKs as rebels (stay in faction, do not back the government). */
export function RebelsCard() {
  const { game: g, mutate } = useGame()
  const parties = g.parties.filter(p => p.seats > 0 && inCoalition(g, p.id))
  const [pid, setPid] = useState('')
  const [votingFor, setVotingFor] = useState<string[] | null>(null)
  const [ask, setAsk] = useState(false)
  const sel = parties.find(p => p.id === pid) ?? parties[0]
  const m = majorityInfo(g)
  const others = g.parties.filter(p => p.seats > 0 && !inCoalition(g, p.id))
  const defaults = g.parties.filter(p => p.seats > 0 && !inCoalition(g, p.id) && !g.government.externalSupportPartyIds.includes(p.id)).map(p => p.id)
  const vf = votingFor ?? defaults
  const tally = tallyNoConfidence(g, vf)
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
      {g.phase === 'simulation' && <div className="mt-4 pt-3 border-t border-line">
        <h4 className="font-bold text-sm mb-1">הפלת הממשלה</h4>
        <p className="text-xs text-tx2 mb-2">הצעת אי-אמון עוברת עם 61 קולות. המורדים המסומנים מצביעים בעד; בחרו אילו מפלגות מחוץ לקואליציה מצטרפות (רע"מ וכו' – תמיכה חיצונית – אינן מצטרפות כברירת מחדל).</p>
        <div className="flex flex-wrap gap-1.5 mb-3">{others.map(p => <label key={p.id} className={`flex items-center gap-1.5 text-xs px-2.5 py-2 rounded-lg border tap ${vf.includes(p.id) ? 'border-accent bg-accent/10' : 'border-line'}`}>
          <input type="checkbox" checked={vf.includes(p.id)} onChange={e => setVotingFor(e.target.checked ? [...vf, p.id] : vf.filter(x => x !== p.id))} />{p.shortName} <span className="num text-tx2">{p.seats}</span></label>)}</div>
        <div className="grid grid-cols-3 gap-2 text-center text-sm mb-2" aria-live="polite"><div className="rounded-lg border border-line p-2">בעד<div className="num text-xl font-extrabold" data-testid="nc-for">{tally.for}</div><div className="text-[11px] text-tx2">מורדים: {tally.rebels}</div></div><div className="rounded-lg border border-line p-2">נגד<div className="num text-xl font-extrabold">{tally.against}</div></div><div className="rounded-lg border border-line p-2">נמנעים<div className="num text-xl font-extrabold">{tally.abstain}</div></div></div>
        <div className="flex items-center gap-2 flex-wrap"><Badge tone={tally.passes ? 'bad' : 'ok'}>{tally.passes ? 'ההצעה תעבור (61+)' : `חסרים ${61 - tally.for} קולות`}</Badge>
          <Btn variant="danger" onClick={() => setAsk(true)}>הגשת הצעת אי-אמון</Btn></div>
        <Modal open={ask} onClose={() => setAsk(false)} title="הגשת הצעת אי-אמון">
          <p className="text-sm mb-3">{tally.passes ? `ההצעה צפויה לעבור (${tally.for} בעד). אפשר להרכיב ממשלה חלופית בלי בחירות, או לפזר את הכנסת.` : `ההצעה צפויה להיכשל (${tally.for} מתוך 61). המורדים ישלמו מחיר באחדות הסיעה.`}</p>
          <div className="flex flex-col gap-2">
            {tally.passes && <Btn variant="primary" onClick={() => { setAsk(false); if (mutate(s => { formAlternativeGovernment(s, vf); return 'הממשלה נפלה – מרכיבים ממשלה חלופית' })) go('coalition') }}>הרכבת ממשלה חלופית</Btn>}
            {tally.passes && <Btn variant="danger" onClick={() => { setAsk(false); mutate(s => { submitNoConfidence(s, vf); startCollapseCampaign(s, 'מורדים מהקואליציה הפילו את הממשלה'); return 'הממשלה נפלה – נפתח קמפיין בחירות' }); go('elections') }}>פיזור הכנסת ובחירות</Btn>}
            {!tally.passes && <Btn variant="danger" onClick={() => { setAsk(false); mutate(s => { submitNoConfidence(s, vf); return 'הצעת האי-אמון נכשלה' }) }}>הגשה בכל זאת</Btn>}
            <Btn onClick={() => setAsk(false)}>ביטול</Btn></div>
        </Modal>
      </div>}
    </Card>)
}
