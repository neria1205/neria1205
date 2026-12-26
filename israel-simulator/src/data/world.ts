import m24 from '../../config/ministries24.json'
import { REAL_OUTLETS, type Orientation } from './realMedia'
import type { GroupDef, Ministry, Positions, EventCategory } from '../types'

/** A4: the one canonical list of 24 portfolios (config/ministries24.json). Formation and cabinet24 both go by Ministry.domainId. */
export function defaultMinistries(): Ministry[] {
  return (m24 as unknown as { domains: { id: string; name: string }[] }).domains.map((d, i) => ({ id: `min-${i + 1}`, domainId: d.id, name: d.name, ministerId: null, deputyIds: [], active: true }))
}

const P = (security: number, economy: number, religion: number, judiciary: number): Positions => ({ security, economy, religion, judiciary })
export const GROUPS: GroupDef[] = [
  { id: 'general', name: 'הציבור הרחב', positions: P(20, 10, -10, -10), sensitivity: { costOfLiving: -1.4, securityCondition: 0.6, unemployment: -1.2, socialCohesion: 0.5 }, coalitionAffinity: 0 },
  { id: 'coalitionVoters', name: 'מצביעי הקואליציה', positions: P(60, 30, 40, 60), sensitivity: { securityCondition: 0.5, costOfLiving: -0.6 }, coalitionAffinity: 1 },
  { id: 'oppositionVoters', name: 'מצביעי האופוזיציה', positions: P(-10, -10, -50, -60), sensitivity: { publicTrust: 0.6, socialCohesion: 0.6 }, coalitionAffinity: -1 },
  { id: 'religious', name: 'ציבור דתי וחרדי', positions: P(40, -20, 90, 55), sensitivity: { costOfLiving: -0.6 }, coalitionAffinity: 0.3 },
  { id: 'secular', name: 'ציבור חילוני', positions: P(10, 30, -80, -40), sensitivity: { economyCondition: 0.4, socialCohesion: 0.4 }, coalitionAffinity: -0.3 },
  { id: 'arab', name: 'אזרחים ערבים', positions: P(-70, -40, 10, -50), sensitivity: { unemployment: -1, socialCohesion: 0.7, infrastructure: 0.5 }, coalitionAffinity: -0.4 },
  { id: 'business', name: 'המגזר העסקי', positions: P(30, 80, -20, 0), sensitivity: { taxRevenue: -0.8, gdpGrowth: 1.2, investment: 1, inflation: -0.8, deficit: -0.4 }, coalitionAffinity: 0 },
  { id: 'workers', name: 'שכירים ועובדים', positions: P(0, -60, 0, -20), sensitivity: { costOfLiving: -1.5, unemployment: -1.5, housingIndex: -0.8 }, coalitionAffinity: 0 },
  { id: 'localAuth', name: 'רשויות מקומיות', positions: P(10, -20, 0, -10), sensitivity: { infrastructure: 0.9, education: 0.6, healthcare: 0.5 }, coalitionAffinity: 0 },
  { id: 'civil', name: 'ארגוני חברה אזרחית', positions: P(-40, -30, -60, -85), sensitivity: { publicTrust: 1, socialCohesion: 0.7 }, coalitionAffinity: -0.6 },
]

export interface Outlet { id: string; name: string; /** static lean toward the right (+) or left (-); the live attitude toward the government is computed in engine/media.ts */ govBias: number; reach: number; medium: string; orientation: Orientation; kind: 'site' | 'channel' | 'paper'; url: string }
const LEAN: Record<Orientation, number> = { right: 0.7, center: 0, left: -0.7, none: 0 }
const MEDIUM = { channel: 'טלוויזיה', paper: 'עיתון', site: 'אתר' } as const
/** The real Israeli outlets (src/data/realMedia.ts), strongest reach first. The outlets are real; all coverage in the game is a fictional simulation. */
export const OUTLETS: Outlet[] = [...REAL_OUTLETS].sort((a, b) => b.reach - a.reach || a.id.localeCompare(b.id)).map(o => ({ id: o.id, name: o.name, govBias: LEAN[o.orientation], reach: o.reach, medium: MEDIUM[o.kind], orientation: o.orientation, kind: o.kind, url: o.url }))

export const CATEGORY_LABEL: Record<EventCategory, string> = {
  security: 'ביטחון לאומי', foreign: 'מדיניות חוץ', economy: 'כלכלה', religion: 'דת ומדינה',
  society: 'חברה ושירותים', law: 'משפט ושלטון', coalition: 'פוליטיקה קואליציונית',
}
export const AXIS_LABEL = { security: 'ביטחון', economy: 'כלכלה', religion: 'דת ומדינה', judiciary: 'מערכת משפט' } as const
export const AXIS_POLES = {
  security: ['יונית', 'ניצית'], economy: ['חברתית', 'שוק חופשי'], religion: ['חילונית', 'דתית'], judiciary: ['מגנה על בג"ץ', 'תומכת ברפורמה'],
} as const
