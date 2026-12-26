import type { GameState } from '../types'
import { GameError } from '../types'
import cfgRaw from '../../config/tour61.json'
import { logEvent } from './log'
import { Rng } from './rng'
import { clamp, round1 } from '../utils/misc'
import { REAL_OUTLETS } from '../data/realMedia'
import { REG } from './regions'
import { P67, crmOf, crmRel } from './phase67'

/** Tour modifiers (quiet vs with a media crew) and the four field missions of the "מבצעי שטח" tab. */
export interface Mission { id: string; name: string; blurb: string; icon: string; tone: string; reputation?: number; recognition?: number; integrity?: number; risk?: number; riskRep?: number; riskRecognition?: number; riskLabel?: string; headline?: boolean; crm?: number; regionBonus?: number; localStanding?: number; mayor?: boolean; cost?: number; influence?: number; network?: number }
export const TOUR = cfgRaw as unknown as { brief: { influence: number; billBoost: number; billBoostMonths: number; pressure: { influence: number; reputation: number }; image: { reputation: number }; exposeChance: number; exposeIntegrity: number; exposeReputation: number }; reply: { recognition: number; reputation: number }; modifier: { quiet: { localStanding: number; reputation: number }; media: { recognition: number; headlineRisk: number; headlineRep: number } }; missions: Mission[] }

const need = (s: GameState) => {
  const k = s.career61; const c = s.career; if (!k || !c) throw new GameError('אין קריירה פעילה.', 'NO_CAREER')
  if (c.legacy) throw new GameError('הקריירה הסתיימה.', 'ENDED')
  return { k, c }
}
const outlet = (s: GameState) => new Rng(s).pick(REAL_OUTLETS).name

/** after a tour/visit: a quiet meeting builds trust, a media crew boosts exposure and may produce a headline (with a small risk) */
export function tourModifier(s: GameState, media: boolean) {
  const { c } = need(s); const M = TOUR.modifier
  if (!media) { c.localStanding = round1(clamp(c.localStanding + M.quiet.localStanding)); c.reputation = round1(clamp(c.reputation + M.quiet.reputation)); return }
  c.recognition = round1(clamp(c.recognition + M.media.recognition))
  const rng = new Rng(s)
  if (rng.chance(M.media.headlineRisk)) { c.reputation = round1(clamp(c.reputation + M.media.headlineRep)); logEvent(s, 'player', 'visit', `הסיור עם צוות תקשורת הפך לכותרת שלילית ב${outlet(s)}`) }
  else logEvent(s, 'player', 'visit', `הסיור סוקר ב${outlet(s)}`)
}

export function missionAction(s: GameState, a: { id: string; mayorId?: string }) {
  const { k, c } = need(s); const m = TOUR.missions.find(x => x.id === a.id); if (!m) throw new GameError('מבצע לא מוכר.', 'NO_TARGET')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  if (m.cost && k.funds < m.cost) throw new GameError(`אין מספיק כסף (צריך ₪${m.cost}K).`, 'NO_FUNDS')
  const crm = m.mayor ? P67.contacts.find(x => x.id === a.mayorId && x.cat === 'mayor') : undefined
  if (m.mayor && !crm) throw new GameError('בחרו ראש עיר.', 'NO_TARGET')
  const bump = (key: 'reputation' | 'recognition' | 'integrity' | 'localStanding' | 'influence' | 'network', v?: number) => { if (v) c[key] = round1(clamp(c[key] + v)) }
  k.actionsLeft -= 1; if (m.cost) k.funds -= m.cost
  const rng = new Rng(s); const bad = !!m.risk && rng.chance(m.risk)
  bump('reputation', m.reputation); bump('recognition', m.recognition); bump('integrity', m.integrity); bump('localStanding', m.localStanding); bump('influence', m.influence); bump('network', m.network)
  if (bad) { bump('reputation', m.riskRep); bump('recognition', m.riskRecognition) }
  if (crm) {
    const st = crmOf(s); st.rel[crm.id] = clamp(crmRel(s, crm.id) + (m.crm ?? 0))
    const rb = (k.regionBonus ??= {}); const r = REG.regions[Math.abs([...crm.id].reduce((h, ch) => h + ch.charCodeAt(0), 0)) % REG.regions.length]
    rb[r.id] = round1(Math.min(20, (rb[r.id] ?? 0) + (m.regionBonus ?? 0)))
  }
  logEvent(s, 'player', 'visit', `${m.name}${crm ? ` עם ${crm.name}` : ''}${bad ? ': עם תקלה' : ''}${m.headline ? ` (סוקר ב${outlet(s)})` : ''}`)
}

/** "הגב" under a feed post: once a month, a small awareness boost (free, no action) */
export function feedReply(s: GameState) {
  const { k, c } = need(s); if (k.feedReply === k.month) throw new GameError('כבר הגבתם החודש.', 'DONE')
  k.feedReply = k.month; c.recognition = round1(clamp(c.recognition + TOUR.reply.recognition)); c.reputation = round1(clamp(c.reputation + TOUR.reply.reputation))
  logEvent(s, 'player', 'visit', 'תגובה בפיד הפוליטי')
}

/** off-the-record journalist briefing: 1 action, a goal and a real outlet; a small chance the source is exposed */
export function briefAction(s: GameState, a: { goal: 'bill' | 'pressure' | 'image'; outletId: string }) {
  const { k, c } = need(s); const B = TOUR.brief; const o = REAL_OUTLETS.find(x => x.id === a.outletId); if (!o) throw new GameError('בחרו ערוץ.', 'NO_OUTLET')
  if (k.actionsLeft <= 0) throw new GameError('נגמרו הפעולות לחודש הזה.', 'NO_ACTIONS')
  k.actionsLeft -= 1; const rng = new Rng(s)
  const add = (key: 'influence' | 'reputation' | 'integrity', v: number) => { c[key] = round1(clamp(c[key] + v)) }
  if (a.goal === 'bill') {
    add('influence', B.influence); const mine = s.bills.filter(b => b.author === 'player' && b.stage !== 'passed' && b.stage !== 'failed' && b.stage !== 'withdrawn').pop()
    if (mine) { const f = (k.field ??= {}); (f.boosts ??= {})[mine.topic] = { value: B.billBoost, until: k.month + B.billBoostMonths } }
  } else if (a.goal === 'pressure') { add('influence', B.pressure.influence); add('reputation', B.pressure.reputation) }
  else add('reputation', B.image.reputation)
  const exposed = rng.chance(B.exposeChance)
  if (exposed) { add('integrity', B.exposeIntegrity); add('reputation', B.exposeReputation) }
  logEvent(s, 'player', 'visit', `תדרוך ל${o.name}${a.goal === 'pressure' ? ' בנושא יריב' : ''}: ${exposed ? 'המקור נחשף' : 'פורסם ללא ייחוס'}`)
}
