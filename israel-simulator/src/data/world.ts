import type { GroupDef, Ministry, Positions, EventCategory } from '../types'

export const DEFAULT_MINISTRY_NAMES: string[] = [
  'ביטחון', 'אוצר', 'משפטים', 'חוץ', 'ביטחון לאומי', 'פנים', 'חינוך', 'בריאות', 'תחבורה', 'כלכלה',
  'תקשורת', 'אנרגיה', 'חקלאות', 'הגנת הסביבה', 'רווחה', 'שירותי דת', 'עלייה וקליטה', 'תרבות וספורט',
  'תיירות', 'מדע וטכנולוגיה', 'שיתוף פעולה אזורי',
]
export function defaultMinistries(): Ministry[] {
  return DEFAULT_MINISTRY_NAMES.map((name, i) => ({ id: `min-${i + 1}`, name, ministerId: null, deputyIds: [], active: true }))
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

export interface Outlet { id: string; name: string; govBias: number; reach: number; medium: string }
/** Fictional in-game outlets – not real media organisations. */
export const OUTLETS: Outlet[] = [
  { id: 'o-channel', name: 'חדשות הערב (ערוץ בדיוני)', govBias: 0, reach: 90, medium: 'טלוויזיה' },
  { id: 'o-paper', name: 'הדור (עיתון בדיוני)', govBias: -0.5, reach: 60, medium: 'עיתון' },
  { id: 'o-patriot', name: 'קול הלאום (ערוץ בדיוני)', govBias: 0.7, reach: 65, medium: 'טלוויזיה' },
  { id: 'o-web', name: 'נטפרסום (אתר בדיוני)', govBias: -0.2, reach: 75, medium: 'אתר חדשות' },
  { id: 'o-social', name: 'הרשת (רשתות חברתיות בדיוניות)', govBias: -0.1, reach: 95, medium: 'רשתות חברתיות' },
  { id: 'o-radio', name: 'רדיו הצהריים (בדיוני)', govBias: 0.2, reach: 55, medium: 'רדיו ופודקאסט' },
]

export const CATEGORY_LABEL: Record<EventCategory, string> = {
  security: 'ביטחון לאומי', foreign: 'מדיניות חוץ', economy: 'כלכלה', religion: 'דת ומדינה',
  society: 'חברה ושירותים', law: 'משפט ושלטון', coalition: 'פוליטיקה קואליציונית',
}
export const AXIS_LABEL = { security: 'ביטחון', economy: 'כלכלה', religion: 'דת ומדינה', judiciary: 'מערכת משפט' } as const
export const AXIS_POLES = {
  security: ['יונית', 'ניצית'], economy: ['חברתית', 'שוק חופשי'], religion: ['חילונית', 'דתית'], judiciary: ['מגנה על בג"ץ', 'תומכת ברפורמה'],
} as const
