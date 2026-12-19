import type { Positions } from '../types'

const P = (security: number, economy: number, religion: number, judiciary: number): Positions => ({ security, economy, religion, judiciary })

/** Simulated public groups for the political context engine. Positions are SIMULATION variables, not claims
 *  about every member of a real-world group; groups are never treated as homogeneous. */
export interface ContextGroup { id: string; name: string; positions: Positions; priorities: string[]; sensitivity: number; protest: number }
export const CONTEXT_GROUPS: ContextGroup[] = [
  { id: 'right', name: 'מצביעי ימין', positions: P(85, 45, 40, 75), priorities: ['ביטחון', 'זהות לאומית'], sensitivity: 0.8, protest: 0.5 },
  { id: 'modRight', name: 'ימין מתון', positions: P(50, 40, 0, 30), priorities: ['ביטחון', 'כלכלה'], sensitivity: 0.6, protest: 0.3 },
  { id: 'center', name: 'מרכז', positions: P(15, 20, -30, -20), priorities: ['יציבות', 'יוקר המחיה'], sensitivity: 0.5, protest: 0.2 },
  { id: 'modLeft', name: 'שמאל מתון', positions: P(-35, -30, -55, -60), priorities: ['שלטון החוק', 'חברה'], sensitivity: 0.6, protest: 0.35 },
  { id: 'left', name: 'מצביעי שמאל', positions: P(-75, -60, -75, -85), priorities: ['שלום', 'שוויון'], sensitivity: 0.8, protest: 0.55 },
  { id: 'haredi', name: 'קהילות חרדיות', positions: P(35, -25, 100, 55), priorities: ['תקציבי תורה', 'פטור מגיוס'], sensitivity: 0.7, protest: 0.45 },
  { id: 'natReligious', name: 'ציבור דתי-לאומי', positions: P(80, 20, 70, 70), priorities: ['התיישבות', 'ביטחון'], sensitivity: 0.6, protest: 0.3 },
  { id: 'secularG', name: 'ציבור חילוני', positions: P(10, 30, -85, -40), priorities: ['חופש דת', 'שוויון בנטל'], sensitivity: 0.6, protest: 0.35 },
  { id: 'traditional', name: 'ציבור מסורתי', positions: P(55, 10, 30, 25), priorities: ['יוקר המחיה', 'משפחה'], sensitivity: 0.5, protest: 0.2 },
  { id: 'arabG', name: 'אזרחים ערבים', positions: P(-65, -40, 10, -50), priorities: ['שוויון', 'ביטחון אישי', 'תקציבים'], sensitivity: 0.7, protest: 0.4 },
  { id: 'young', name: 'צעירים', positions: P(5, -20, -60, -40), priorities: ['דיור', 'תעסוקה'], sensitivity: 0.7, protest: 0.45 },
  { id: 'businessG', name: 'המגזר העסקי', positions: P(30, 80, -20, 0), priorities: ['יציבות', 'מיסוי'], sensitivity: 0.5, protest: 0.15 },
  { id: 'labor', name: 'ארגוני עובדים', positions: P(0, -70, -10, -30), priorities: ['שכר', 'זכויות'], sensitivity: 0.6, protest: 0.5 },
  { id: 'localG', name: 'רשויות מקומיות', positions: P(10, -20, 0, -10), priorities: ['תקציבים', 'שירותים'], sensitivity: 0.4, protest: 0.25 },
  { id: 'civilG', name: 'ארגוני חברה אזרחית', positions: P(-40, -30, -60, -85), priorities: ['זכויות', 'שקיפות'], sensitivity: 0.7, protest: 0.5 },
]

/** International actors. Start values are GAME ASSUMPTIONS (editable), not measurements. `lean` = what the
 *  actor tends to welcome: positive = aligned with that pole of the axis. */
export interface IntlDef { id: string; name: string; start: number; lean: Positions; weight: number; note: string }
export const INTL_ACTORS: IntlDef[] = [
  { id: 'us', name: 'ארצות הברית', start: 70, lean: P(30, 40, 0, 10), weight: 1, note: 'שיתוף פעולה ביטחוני וכלכלי הדוק' },
  { id: 'eu', name: 'האיחוד האירופי', start: 50, lean: P(-35, -10, -30, -55), weight: 0.9, note: 'רגיש לשלטון חוק וזכויות אדם' },
  { id: 'uk', name: 'בריטניה', start: 58, lean: P(-5, 20, -20, -30), weight: 0.7, note: 'שותפה דיפלומטית וכלכלית' },
  { id: 'fr', name: 'צרפת', start: 52, lean: P(-30, -5, -35, -40), weight: 0.7, note: 'מעורבת בדיפלומטיה אזורית' },
  { id: 'de', name: 'גרמניה', start: 60, lean: P(-10, 10, -25, -35), weight: 0.7, note: 'שותפה כלכלית וביטחונית' },
  { id: 'eg', name: 'מצרים', start: 55, lean: P(-25, 0, 10, 0), weight: 0.8, note: 'שיתוף ביטחוני ותיווך אזורי' },
  { id: 'jo', name: 'ירדן', start: 52, lean: P(-30, 0, 10, 0), weight: 0.8, note: 'שיתוף ביטחוני רגיש' },
  { id: 'gulf', name: 'מדינות המפרץ', start: 48, lean: P(-10, 35, 5, 0), weight: 0.7, note: 'מעוניינות ביציבות ובשיתוף כלכלי' },
  { id: 'un', name: 'מוסדות האו"ם', start: 38, lean: P(-55, -20, -30, -45), weight: 0.6, note: 'ביקורתיים כלפי מדיניות ביטחון נוקשה' },
]
