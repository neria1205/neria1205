import { useState } from 'react'
import { useGame } from '../store/gameStore'
import { Badge, Btn, Card, Field, Modal } from './ui'
import { inCoalition, majorityInfo } from '../engine/coalition'
import { partyRoster, sortMksByListPosition, setRebel, submitNoConfidence, tallyNoConfidence } from '../engine/members'
import { constructiveNoConfidence, constructiveStatus, dissolutionTally, dissolveKnesset, willingCoalition } from '../engine/govchange'
import { motionStances, votersOf, STANCE_LABEL, type StanceRow } from '../engine/govstance'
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
  const { game: g, mutate, apply } = useGame()
  const [votingFor, setVotingFor] = useState<string[] | null>(null)
  const [ask, setAsk] = useState(false)
  const arch = !!g.architect?.active
  const others = g.parties.filter(p => p.seats > 0 && !inCoalition(g, p.id))
  const [alt, setAlt] = useState('')
  const altId = others.some(p => p.id === alt) ? alt : (others.slice().sort((a, b) => b.seats - a.seats)[0]?.id ?? '')
  const free = g.parties.filter(p => p.seats > 0 && !inCoalition(g, p.id) && !g.government.externalSupportPartyIds.includes(p.id)).map(p => p.id)
  const cRows = motionStances(g, 'constructive', altId); const dRows = motionStances(g, 'dissolve', altId)
  const cv = votersOf(g, cRows); const dv = votersOf(g, dRows)
  const vf = arch ? (votingFor ?? free) : cv.votingFor; const defect = arch ? [] : cv.defectors
  const dvf = arch ? vf : dv.votingFor
  const tally = tallyNoConfidence(g, vf.filter(id => !g.government.coalitionPartyIds.includes(id) || defect.includes(id)), defect); const dis = dissolutionTally(g, dvf, arch ? [] : dv.defectors); const willing = willingCoalition(g)
  if (g.phase !== 'simulation') return null
  const cs = constructiveStatus(g, vf, altId, defect); const mineP = g.career?.partyId
  const allowed = arch || !g.career || (isSittingMk(g) && !!mineP && !inCoalition(g, mineP))
  const canAct = (g.career61?.actionsLeft ?? 0) > 0 && !g.career?.legacy
  if (!allowed) return <p className="mt-4 pt-3 border-t border-line text-xs text-tx2" data-testid="gov-change-locked">הפלת הממשלה פתוחה רק לחברי כנסת באופוזיציה.</p>
  const chip = (r: StanceRow, motion: 'constructive' | 'dissolve') => { const p = g.parties.find(x => x.id === r.id)!; const tone = r.stance === 'backed' ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200' : r.stance === 'persuadable' ? 'border-amber-400/50 bg-amber-400/10 text-amber-200' : 'border-line bg-black/20 text-tx2 opacity-70'
    return (<li key={r.id} className={`rounded-xl border p-2.5 grid gap-1.5 ${tone}`} data-testid={`stance-${motion}-${r.id}`} data-stance={r.stance}>
      <div className="flex items-center justify-between gap-2"><b className="text-sm min-w-0 truncate">{p.shortName} <bdi dir="ltr" className="num text-tx2 inline-block">{p.seats}</bdi></b><span className="shrink-0 whitespace-nowrap text-[11px] font-bold">{STANCE_LABEL[r.stance]}</span></div>
      <p className="text-[11px] leading-snug">{r.reason}</p>
      {r.stance === 'persuadable' && <Btn size="sm" className="min-h-[44px]" disabled={!canAct} data-testid={`recruit-${motion}-${r.id}`} onClick={() => apply({ type: 'CAREER61_GOVRECRUIT', motion, altId, partyId: r.id })}>גייס תמיכה (פעולה 1) · סיכוי <bdi dir="ltr" className="num inline-block">{r.chance}%</bdi></Btn>}</li>) }
  return (
      <div className="mt-4 pt-3 border-t border-line grid gap-3 pb-36" data-testid="gov-change">
        <p className="text-xs text-tx2">שתי דרכים שונות לסיים ממשלה. כל מפלגה מחליטה לפי הקרבה האידיאולוגית, האמון ביו"ר והמצב בסקרים. אפשר לגייס מתלבטות.</p>
        {arch && <div className="flex flex-wrap gap-1.5" data-testid="arch-parties">{others.map(p => <label key={p.id} className={`flex items-center gap-1.5 text-xs px-2.5 min-h-[44px] rounded-lg border tap ${vf.includes(p.id) ? 'border-accent bg-accent/10' : 'border-line'}`}>
          <input type="checkbox" checked={vf.includes(p.id)} onChange={e => setVotingFor(e.target.checked ? [...vf, p.id] : vf.filter(x => x !== p.id))} />{p.shortName} <span className="num text-tx2">{p.seats}</span></label>)}</div>}
        <section className="rounded-xl border border-line p-3 grid gap-2" data-testid="constructive-card">
          <h4 className="font-bold text-sm flex items-center gap-2"><Landmark size={16} strokeWidth={1.75} aria-hidden />הצבעת אי-אמון קונסטרוקטיבית</h4>
          <p className="text-xs text-tx2">נדרש מועמד חלופי לראשות הממשלה ותמיכה של 61 ח"כים לפחות. הממשלה החלופית מושבעת ישר, בלי בחירות. מפלגות רחוקות אידיאולוגית מהגוש יסרבו.</p>
          <label className="grid gap-1 text-xs text-tx2">ראש הממשלה החלופי (ראש מפלגה)<select className="input" value={altId} onChange={e => setAlt(e.target.value)} data-testid="alt-pm">{others.map(p => <option key={p.id} value={p.id}>{p.hebrewName} · {leaderOf(g, p).name}</option>)}</select></label>
          {!arch && <ul className="grid gap-2" data-testid="stance-list-constructive">{cRows.map(r => chip(r, 'constructive'))}</ul>}
          <div className="flex items-center gap-2 flex-wrap"><bdi dir="ltr" className="num font-extrabold text-lg inline-block" data-testid="nc-for">{cs.for}/61</bdi><Badge tone={cs.ok ? 'ok' : 'warn'}>{cs.ok ? 'הקואליציה החלופית מוכנה' : cs.reason}</Badge>
            <Btn variant="danger" className="min-h-[44px]" disabled={!cs.ok} data-testid="constructive-go" onClick={() => { if (mutate(s => { constructiveNoConfidence(s, vf, altId, defect); return 'ממשלה חלופית הושבעה בלי בחירות' })) go('coalition') }}>הצבעת אי-אמון קונסטרוקטיבית</Btn></div>
          {!cs.ok && cs.hasAlt && <Btn size="sm" className="min-h-[44px]" onClick={() => setAsk(true)}>הגשה בכל זאת (תיכשל)</Btn>}</section>
        <section className="rounded-xl border border-line p-3 grid gap-2" data-testid="dissolve-card">
          <h4 className="font-bold text-sm flex items-center gap-2"><Gavel size={16} strokeWidth={1.75} aria-hidden />חוק לפיזור הכנסת והקדמת בחירות</h4>
          <p className="text-xs text-tx2">דורש רוב של 61 ח"כים. הפיזור לא מושיב ראש ממשלה חלופי, ולכן גם מפלגות רחוקות אידיאולוגית יכולות להצביע יחד. מפלגות שחוששות להפסיד מנדטים יתנגדו.</p>
          {!arch && <ul className="grid gap-2" data-testid="stance-list-dissolve">{dRows.map(r => chip(r, 'dissolve'))}</ul>}
          {arch && willing.length > 0 && <p className="text-[11px] text-tx2">שותפות מסויגות: {willing.map(id => g.parties.find(x => x.id === id)?.shortName).join(', ')}</p>}
          <div className="flex items-center gap-2 flex-wrap"><bdi dir="ltr" className="num font-extrabold text-lg inline-block" data-testid="dis-for">{dis.for}/61</bdi><Badge tone={dis.passes ? 'ok' : 'warn'}>{dis.passes ? 'יש רוב לפיזור' : `חסרים ${61 - dis.for} קולות`}</Badge>
            <Btn variant="danger" className="min-h-[44px]" disabled={!dis.passes} data-testid="dissolve-go" onClick={() => { if (mutate(s => { dissolveKnesset(s, dvf, arch ? [] : dv.defectors); return 'הכנסת פוזרה – נפתח קמפיין בחירות' })) go('elections') }}>הצעת חוק פיזור הכנסת</Btn></div></section>
        <Modal open={ask} onClose={() => setAsk(false)} title="הגשת הצעת אי-אמון">
          <p className="text-sm mb-3">ההצעה צפויה להיכשל ({tally.for} מתוך 61). המורדים ישלמו מחיר באחדות הסיעה.</p>
          <div className="flex flex-col gap-2"><Btn variant="danger" onClick={() => { setAsk(false); mutate(s => { submitNoConfidence(s, vf.filter(id => !s.government.coalitionPartyIds.includes(id))); return 'הצעת האי-אמון נכשלה' }) }}>הגשה בכל זאת</Btn><Btn onClick={() => setAsk(false)}>ביטול</Btn></div>
        </Modal>
      </div>  )
}
