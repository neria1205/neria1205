import type { Effect, Stance } from '../types'

/**
 * Deterministic local interpreter for free-text player decisions / instructions.
 * This is the offline fallback. An AI model may later replace `interpretText` through the
 * NarrativeProvider hook (see engine/narrative.ts) – not connected by default.
 */
export interface Interpretation {
  stance: Stance
  effects: Effect[]
  notes: string[]
  volatility: number
  resolveChance: number
  recognised: boolean
}

interface Rule { re: RegExp; note: string; stance?: Stance; effects?: Effect[]; vol?: number; resolve?: number }
const E = (key: Effect['key'], delta: number, reason: string): Effect => ({ key, delta, reason })

const RULES: Rule[] = [
  { re: /(העל[אהו]|הגבר|הגביר|הטל).{0,12}מס|מס.{0,10}(יעלה|גבוה)/, note: 'העלאת מסים', stance: { economy: -50 },
    effects: [E('taxRevenue', 0.8, 'העלאת מסים מגדילה הכנסות'), E('deficit', -0.4, 'הכנסות נוספות מצמצמות גירעון'), E('gdpGrowth', -0.2, 'מס גבוה מעכב פעילות'), E('investment', -3, 'עלייה בנטל המס מרתיעה משקיעים')] },
  { re: /(הורי?ד|הפחי?ת|הקל|בטל|הקלת).{0,12}מס/, note: 'הפחתת מסים', stance: { economy: 60 },
    effects: [E('taxRevenue', -0.8, 'הפחתת מסים מקטינה הכנסות'), E('deficit', 0.5, 'אובדן הכנסות מגדיל גירעון'), E('gdpGrowth', 0.2, 'הקלת מס מעודדת צריכה'), E('investment', 3, 'עידוד השקעות')] },
  { re: /קיצוץ|קצץ|צמצם.{0,8}הוצאות|צנע/, note: 'קיצוץ בהוצאות', stance: { economy: 60 }, effects: [E('expenditure', -0.6, 'קיצוץ הוצאה'), E('deficit', -0.5, 'קיצוץ מצמצם גירעון'), E('healthcare', -0.8, 'פגיעה בשירותים'), E('education', -0.8, 'פגיעה בשירותים')] },
  { re: /הגדי?ל.{0,12}(תקציב|הוצאה)|תוספת תקציב|השקע|השקעה/, note: 'הגדלת הוצאה / השקעה', stance: { economy: -40 }, effects: [E('expenditure', 0.6, 'תוספת הוצאה'), E('deficit', 0.4, 'מימון בגירעון'), E('infrastructure', 1.5, 'השקעה בשירותים ובתשתיות'), E('socialCohesion', 0.5, 'מענה לצרכים חברתיים')] },
  { re: /גיוס|חרדים|חרדי|פטור/, note: 'סוגיית הגיוס והחרדים', stance: { religion: -50, security: 25 }, effects: [E('socialCohesion', -1, 'מתח סביב סוגיית הנטל')], vol: 0.6 },
  { re: /(שבת|דת|הלכה|רבנות|ישיבות)/, note: 'סוגיית דת ומדינה', stance: { religion: 40 }, effects: [E('socialCohesion', -0.5, 'פולמוס דת ומדינה')], vol: 0.45 },
  { re: /(מבצע|תקיפה|הרתעה|צבא|מילואים|לחימה|חיסול|נחרצות)/, note: 'צעד ביטחוני תקיף', stance: { security: 75 }, effects: [E('securityCondition', 3, 'הרתעה ושיפור יכולת'), E('intlRelations', -2, 'ביקורת בינלאומית'), E('defenseSpend', 0.2, 'עלות מבצעית')], vol: 0.55 },
  { re: /(הסכם|משא ומתן|מו"מ|פשרה|דיפלומט|תיווך|הפסקת אש|שיחות)/, note: 'מהלך מדיני-דיפלומטי', stance: { security: -35 }, effects: [E('intlRelations', 3, 'דיפלומטיה מחזקת קשרים'), E('securityCondition', 1, 'הפחתת חיכוך')], vol: 0.3, resolve: 0.65 },
  { re: /(בג"ץ|בית המשפט|רפורמה משפטית|היועצ|פרקליטות|שיפוט|חוק יסוד)/, note: 'מהלך משפטי-חוקתי', stance: { judiciary: 60 }, effects: [E('publicTrust', -1.5, 'מחלוקת על הליך חוקתי'), E('socialCohesion', -1, 'קיטוב סביב המערכת המשפטית')], vol: 0.6 },
  { re: /(ועדת חקירה|שקיפות|בדיקה|ועדה)/, note: 'הקמת ועדה / שקיפות', stance: { judiciary: -25 }, effects: [E('publicTrust', 1.5, 'שקיפות מגבירה אמון')], vol: 0.2, resolve: 0.7 },
  { re: /(בריאות|בית חולים|רופאים)/, note: 'מדיניות בריאות', stance: { economy: -30 }, effects: [E('healthcare', 2, 'מענה במערכת הבריאות'), E('deficit', 0.2, 'עלות תקציבית')] },
  { re: /(חינוך|מורים|בתי ספר)/, note: 'מדיניות חינוך', stance: { economy: -20 }, effects: [E('education', 2, 'מענה במערכת החינוך'), E('deficit', 0.2, 'עלות תקציבית')] },
  { re: /(דיור|דירות|קרקעות|בנייה)/, note: 'מדיניות דיור', stance: { economy: 20 }, effects: [E('housingIndex', -2, 'הגדלת היצע'), E('infrastructure', 1, 'פיתוח')] },
  { re: /(תשתיות|כבישים|רכבת|תחבורה)/, note: 'השקעה בתשתיות', stance: { economy: -10 }, effects: [E('infrastructure', 2, 'השקעה בתשתיות'), E('deficit', 0.2, 'עלות'), E('investment', 1, 'שיפור אקלים עסקי')] },
  { re: /(ערבים|ערבי|חברה ערבית|רע"מ)/, note: 'מדיניות כלפי החברה הערבית', stance: { security: -40, economy: -30 }, effects: [E('socialCohesion', 1, 'מענה למגזר מודר')], vol: 0.5 },
  { re: /(התנצל|הודה|בטעות|תיקון)/, note: 'הודאה ותיקון', stance: { judiciary: -15 }, effects: [E('publicTrust', 1.5, 'כנות מחזקת אמון')], vol: 0.2 },
  { re: /(אכיפה|משטרה|סדר ציבורי|עצור)/, note: 'אכיפה ומשטרה', stance: { security: 50, judiciary: 25 }, effects: [E('securityCondition', 1, 'אכיפה'), E('socialCohesion', -1, 'מתח באוכלוסייה')], vol: 0.5 },
]

export function interpretText(text: string): Interpretation {
  const t = text.trim()
  const out: Interpretation = { stance: {}, effects: [], notes: [], volatility: 0.35, resolveChance: 0.5, recognised: false }
  if (!t) return out
  let hit = 0
  for (const r of RULES) {
    if (!r.re.test(t)) continue
    hit++
    out.notes.push(r.note)
    for (const [k, v] of Object.entries(r.stance ?? {}) as [keyof Stance, number][]) {
      const cur = out.stance[k]
      out.stance[k] = cur === undefined ? v : Math.round((cur + v) / 2)
    }
    for (const e of r.effects ?? []) out.effects.push({ ...e })
    if (r.vol) out.volatility = Math.max(out.volatility, r.vol)
    if (r.resolve) out.resolveChance = Math.max(out.resolveChance, r.resolve)
  }
  out.recognised = hit > 0
  // intensity words
  if (/(מיידית|דחוף|בכל מחיר|ללא פשרות|נחרץ)/.test(t)) { out.volatility = Math.min(1, out.volatility + 0.2); for (const k of Object.keys(out.stance) as (keyof Stance)[]) out.stance[k] = Math.max(-100, Math.min(100, Math.round((out.stance[k] ?? 0) * 1.25))) }
  if (/(בהדרגה|בזהירות|בהסכמה|בשיתוף)/.test(t)) { out.volatility = Math.max(0.1, out.volatility - 0.15); out.resolveChance = Math.min(0.9, out.resolveChance + 0.1) }
  if (!hit) out.notes.push('ההחלטה נקלטה כהנחיה כללית; לא זוהו מילות מפתח ולכן ההשפעה מוגבלת וכוללת סיכון לתפיסת היסוס')
  return out
}

export function scaleEffects(effects: Effect[], f: number, prefix = ''): Effect[] {
  return effects.map(e => ({ ...e, delta: Math.round(e.delta * f * 100) / 100, reason: prefix + e.reason }))
}
