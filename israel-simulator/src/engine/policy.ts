import type { Effect, GameState, Stance } from '../types'
import { GameError } from '../types'
import { assertDirect } from './powers'
import { clone } from '../utils/misc'
import { runAction } from './action'
import { closeBudgetBill } from './budget'

export interface PolicyDef {
  id: string; label: string; benefits: string; costs: string; politicalCost: string; risks: string; shortTerm: string; longTerm: string
  stance: Stance; effects: Effect[]; delayed: { afterMonths: number; effects: Effect[]; label: string }[]
}
const e = (key: Effect['key'], delta: number, reason: string): Effect => ({ key, delta, reason })

export const POLICIES: PolicyDef[] = [
  { id: 'tax-up', label: 'העלאת מסים', benefits: 'הכנסות נוספות וצמצום גירעון', costs: 'האטה בפעילות כלכלית', politicalCost: 'פגיעה בתמיכת העסקים והשכירים', risks: 'ירידה בהשקעות', shortTerm: 'הכנסות עולות מיד', longTerm: 'האטה בצמיחה בעוד 6–12 חודשים', stance: { economy: -45 },
    effects: [e('taxRevenue', 1.0, 'העלאת שיעורי המס'), e('deficit', -0.5, 'הכנסות נוספות'), e('investment', -3, 'נטל מס גבוה מרתיע השקעות')],
    delayed: [{ afterMonths: 6, label: 'השפעת העלאת המס על הצמיחה', effects: [e('gdpGrowth', -0.4, 'מס גבוה מאט פעילות'), e('unemployment', 0.2, 'האטה בגיוסים')] }] },
  { id: 'tax-down', label: 'הפחתת מסים', benefits: 'עידוד צמיחה והשקעות', costs: 'אובדן הכנסות', politicalCost: 'ביקורת על פגיעה בשירותים', risks: 'הרחבת הגירעון', shortTerm: 'פופולרי מיידית', longTerm: 'צמיחה מוגברת בעוד 6–12 חודשים',
    stance: { economy: 60 }, effects: [e('taxRevenue', -1.0, 'הפחתת שיעורי המס'), e('deficit', 0.6, 'אובדן הכנסות'), e('investment', 3, 'שיפור אקלים עסקי')],
    delayed: [{ afterMonths: 6, label: 'השפעת הפחתת המס על הצמיחה', effects: [e('gdpGrowth', 0.4, 'פעילות מוגברת'), e('unemployment', -0.2, 'גיוסים')] }] },
  { id: 'spend-up', label: 'הגדלת הוצאה ציבורית', benefits: 'שיפור שירותי בריאות וחינוך', costs: 'הגדלת גירעון וחוב', politicalCost: 'התנגדות האוצר והמגזר העסקי', risks: 'עלייה באינפלציה', shortTerm: 'שיפור שירותים בעוד 3 חודשים', longTerm: 'עומס חוב עתידי',
    stance: { economy: -50 }, effects: [e('expenditure', 1.0, 'הגדלת הוצאה'), e('deficit', 0.8, 'מימון בגירעון')],
    delayed: [{ afterMonths: 3, label: 'הגדלת הוצאה מתורגמת לשירותים', effects: [e('healthcare', 2, 'תוספת תקציב'), e('education', 2, 'תוספת תקציב'), e('inflation', 0.2, 'ביקוש מוגבר')] }] },
  { id: 'spend-down', label: 'קיצוץ הוצאה ציבורית', benefits: 'צמצום גירעון וחוב', costs: 'פגיעה בשירותים', politicalCost: 'מחאה של עובדי ציבור ושותפי קואליציה', risks: 'האטה כלכלית', shortTerm: 'חיסכון מיידי', longTerm: 'שחיקת שירותים',
    stance: { economy: 60 }, effects: [e('expenditure', -1.0, 'קיצוץ הוצאה'), e('deficit', -0.8, 'קיצוץ מצמצם גירעון')],
    delayed: [{ afterMonths: 3, label: 'קיצוץ משפיע על השירותים', effects: [e('healthcare', -2, 'קיצוץ תקציבי'), e('education', -2, 'קיצוץ תקציבי'), e('socialCohesion', -1, 'מחאה על קיצוצים')] }] },
  { id: 'defense-up', label: 'הגדלת תקציב הביטחון', benefits: 'שיפור כשירות והרתעה', costs: 'לחץ על הגירעון', politicalCost: 'התנגדות מפלגות חברתיות', risks: 'תחרות על משאבים', shortTerm: 'שיפור כשירות הדרגתי', longTerm: 'הרתעה לאורך זמן',
    stance: { security: 60, economy: -20 }, effects: [e('defenseSpend', 0.5, 'הגדלת תקציב ביטחון'), e('expenditure', 0.5, 'הוצאה'), e('deficit', 0.5, 'מימון בגירעון')],
    delayed: [{ afterMonths: 4, label: 'הגדלת הביטחון מתממשת', effects: [e('securityCondition', 3, 'שיפור יכולות והרתעה')] }] },
  { id: 'defense-down', label: 'צמצום תקציב הביטחון', benefits: 'פנוי תקציבי לשירותים', costs: 'שחיקה ביכולות', politicalCost: 'התנגדות ימין וביטחוניסטים', risks: 'פגיעה בהרתעה', shortTerm: 'חיסכון', longTerm: 'סיכון ביטחוני',
    stance: { security: -45, economy: -10 }, effects: [e('defenseSpend', -0.5, 'צמצום תקציב ביטחון'), e('expenditure', -0.5, 'הוצאה פחותה'), e('deficit', -0.5, 'חיסכון')],
    delayed: [{ afterMonths: 4, label: 'צמצום הביטחון מתממש', effects: [e('securityCondition', -3, 'שחיקה ביכולות')] }] },
  { id: 'infra', label: 'פרויקט תשתיות לאומי', benefits: 'תשתיות, תעסוקה וצמיחה עתידית', costs: 'השקעה משמעותית', politicalCost: 'ביקורת על "פילים לבנים"', risks: 'חריגות תקציב', shortTerm: 'תעסוקה בעבודות', longTerm: 'צמיחה ותשתיות משופרות בעוד שנה',
    stance: { economy: -15 }, effects: [e('expenditure', 0.4, 'השקעה בתשתיות'), e('deficit', 0.4, 'מימון')],
    delayed: [{ afterMonths: 2, label: 'תעסוקה מפרויקטי תשתית', effects: [e('unemployment', -0.2, 'תעסוקה בבנייה')] }, { afterMonths: 12, label: 'תשתיות חדשות פעילות', effects: [e('infrastructure', 6, 'פרויקט הושלם'), e('gdpGrowth', 0.3, 'שיפור פריון'), e('investment', 3, 'שיפור סביבה עסקית')] }] },
  { id: 'reform', label: 'רפורמה כלכלית מבנית', benefits: 'תחרות ויעילות', costs: 'פגיעה בקבוצות מוגנות', politicalCost: 'התנגדות ארגוני עובדים וחלק מהקואליציה', risks: 'אי-שקט חברתי', shortTerm: 'מחאות', longTerm: 'שיפור בצמיחה ובמחירים בעוד 12 חודשים',
    stance: { economy: 70 }, effects: [e('socialCohesion', -1.5, 'התנגדות לרפורמה'), e('investment', 2, 'ציפיות חיוביות')],
    delayed: [{ afterMonths: 9, label: 'פירות הרפורמה', effects: [e('gdpGrowth', 0.5, 'יעילות מוגברת'), e('costOfLiving', -3, 'תחרות מורידה מחירים'), e('investment', 4, 'אקלים עסקי משופר')] }] },
]

export function applyPolicy(input: GameState, id: string) {
  if (input.phase !== 'simulation') throw new GameError('מדיניות כלכלית ניתנת ליישום בשלב סימולציית הממשלה.', 'WRONG_PHASE')
  const p = POLICIES.find(x => x.id === id); if (!p) throw new GameError('המדיניות לא נמצאה.')
  assertDirect(input, id.startsWith('defense') ? 'security' : 'economy')
  const s = clone(input)
  const report = runAction(s, { label: p.label, kind: 'economy', stance: p.stance, effects: p.effects, delayed: p.delayed, strength: 0.7 })
  s.lastReport = report
  return { state: s, report }
}

export function approveBudget(input: GameState) {
  if (input.phase !== 'simulation') throw new GameError('אישור תקציב אפשרי בשלב הסימולציה.', 'WRONG_PHASE')
  if (input.economy.budgetApproved) throw new GameError('התקציב כבר אושר.', 'ALREADY_APPROVED')
  const s = clone(input)
  s.economy.budgetApproved = true; s.economy.budgetOverdueMonths = 0; s.economy.budgetFailed = false; delete s.economy.budgetPlan; closeBudgetBill(s)
  const report = runAction(s, { label: 'אישור תקציב המדינה', kind: 'economy', stance: { economy: 10 }, effects: [{ key: 'investment', delta: 1.5, reason: 'ודאות תקציבית' }], strength: 0.5 })
  s.lastReport = report
  return { state: s, report }
}
