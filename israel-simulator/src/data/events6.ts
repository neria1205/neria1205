import type { EffectKey, OptionKind, Stance } from '../types'
import type { EventTemplate } from './events'

type Opt = EventTemplate['options'][number]
const fx = (key: EffectKey, delta: number, reason: string) => ({ key, delta, reason })
function opt(kind: OptionKind, title: string, description: string, stance: Stance, effects: ReturnType<typeof fx>[],
  o: { resolve?: number; vol?: number; fulfills?: string } = {}): Opt {
  return { kind, title, description, stance, effects, resolveChance: o.resolve ?? 0.6, volatility: o.vol ?? 0.3, fulfills: o.fulfills }
}

/** Sixth batch of fictional event templates (invented game material). */
export const EVENT_BATCH_6: EventTemplate[] = [
  { id: 'earthquake-drill', category: 'security', title: 'תרגיל לאומי לרעידת אדמה חושף ליקויים', severity: 'moderate', persistent: false,
    background: 'תרגיל ארצי מראה שתשתיות ומוסדות אינם ערוכים לרעידה חזקה.', development: 'משרד הפנים מבקש תקציב והסדרת תמ"א.',
    actors: ['yashar', 'likud', 'democrats'], interests: 'היערכות מול עלות.', publicImplications: 'חרדה ציבורית.', outcomes: ['היערכות', 'הזנחה'],
    options: [
      opt('firm', 'תוכנית לאומית לחיזוק מבנים', 'אכיפה ומימון.', { economy: -35 }, [fx('infrastructure', 2.5, 'חיזוק מבנים'), fx('securityCondition', 1, 'חוסן'), fx('deficit', 0.5, 'עלות')], { resolve: 0.6, vol: 0.3 }),
      opt('negotiate', 'שותפות עם רשויות ויזמים', 'תמריצי התחדשות.', { economy: 10 }, [fx('infrastructure', 1.5, 'התחדשות'), fx('housingIndex', -0.3, 'היצע')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'תקני בנייה מחמירים לעתיד', 'חקיקה.', { economy: 0 }, [fx('infrastructure', 1, 'תקנים'), fx('investment', -0.3, 'עלויות יזמים')], { resolve: 0.7, vol: 0.3 }),
    ] },
  { id: 'prison-overcrowding', category: 'security', title: 'צפיפות בבתי הכלא', severity: 'moderate', persistent: false,
    background: 'בתי הכלא עמוסים מעבר לתקן ובג"ץ מתערב.', development: 'שב"ס מבקש פתרון.',
    actors: ['otzma', 'democrats', 'yashar'], interests: 'ענישה מול זכויות.', publicImplications: 'אמון באכיפה.', outcomes: ['פתרון', 'משבר'],
    options: [
      opt('firm', 'בניית כלא חדש', 'הרחבה.', { security: 60, economy: -25 }, [fx('securityCondition', 0.8, 'כושר אכיפה'), fx('deficit', 0.3, 'עלות')], { resolve: 0.6, vol: 0.3 }),
      opt('negotiate', 'שחרורים מנהליים ומתווה הקלות', 'איזון.', { security: -15 }, [fx('securityCondition', -0.3, 'סיכון'), fx('publicTrust', 0.5, 'הוגנות')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'ענישה חלופית ומעקב אלקטרוני', 'חלופות.', { security: -5, economy: 15 }, [fx('publicTrust', 0.5, 'רפורמה'), fx('investment', 0.3, 'טכנולוגיה')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'gaza-reconstruction', category: 'foreign', title: 'יוזמה בינלאומית לשיקום והסדרה אזורית', severity: 'high', persistent: false,
    background: 'מדינות שותפות מציעות מימון לשיקום תמורת מתווה מדיני.', development: 'קבינט הממשלה חלוק.',
    actors: ['yashar', 'rzp', 'otzma', 'democrats'], interests: 'ביטחון מול דיפלומטיה.', publicImplications: 'תקווה מול ספק.', outcomes: ['הסכמה', 'דחייה'],
    options: [
      opt('firm', 'דחיית היוזמה', 'עמדה נוקשה.', { security: 80 }, [fx('intlRelations', -3, 'עימות'), fx('securityCondition', 0.5, 'עמדה')], { resolve: 0.45, vol: 0.6 }),
      opt('negotiate', 'הידברות על מנגנוני פיקוח', 'פשרה.', { security: -10 }, [fx('intlRelations', 3, 'שיתוף'), fx('investment', 1, 'ציפיות')], { resolve: 0.55, vol: 0.5 }),
      opt('alternative', 'יוזמה ישראלית חלופית', 'מובילות.', { security: 15, economy: 20 }, [fx('intlRelations', 1.5, 'מובילות'), fx('socialCohesion', -0.3, 'פולמוס')], { resolve: 0.5, vol: 0.3 }),
    ] },
  { id: 'bond-downgrade', category: 'economy', title: 'איום בהורדת דירוג האשראי', severity: 'high', persistent: false,
    background: 'חברת דירוג מאיימת להוריד את הדירוג בשל גירעון ואי-ודאות.', development: 'האוצר נדרש לתוכנית.',
    actors: ['beyachad', 'likud', 'yashar'], interests: 'אמינות פיסקלית.', publicImplications: 'ריבית ומחירים.', outcomes: ['יציבות', 'הורדה'],
    weight: s => 0.3 + Math.max(0, 60 - s.indicators.economyCondition) / 40,
    options: [
      opt('firm', 'תוכנית צנע מיידית', 'קיצוצים.', { economy: 65 }, [fx('deficit', -0.8, 'קיצוץ'), fx('socialCohesion', -1.2, 'פגיעה בשירותים'), fx('investment', 1, 'אמון')], { resolve: 0.6, vol: 0.5 }),
      opt('negotiate', 'מתווה גירעון מדורג עם הבנק המרכזי', 'פריסה.', { economy: 30 }, [fx('deficit', -0.4, 'התכנסות'), fx('investment', 0.7, 'אמון')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'הגדלת הכנסות ממסים והפרטות', 'צד ההכנסות.', { economy: 20 }, [fx('taxRevenue', 0.4, 'הכנסות'), fx('socialCohesion', -0.4, 'נטל')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'labor-union-strike', category: 'economy', title: 'שביתה כללית של ההסתדרות', severity: 'high', persistent: false,
    background: 'איגודי העובדים מכריזים שביתה כללית על רקע חוק שנוי במחלוקת.', development: 'המשק משותק.',
    actors: ['democrats', 'yashar', 'beyachad'], interests: 'עובדים מול מעסיקים.', publicImplications: 'שיתוק המשק.', outcomes: ['הסכם', 'שיתוק'],
    options: [
      opt('firm', 'פנייה לבית הדין לעבודה', 'צו מניעה.', { economy: 40 }, [fx('gdpGrowth', -0.15, 'שיבוש'), fx('socialCohesion', -1.5, 'מתח')], { resolve: 0.45, vol: 0.5 }),
      opt('negotiate', 'מו"מ מיידי עם ההסתדרות', 'הסכם.', { economy: -15 }, [fx('socialCohesion', 0.8, 'הסכם'), fx('deficit', 0.2, 'עלות')], { resolve: 0.8, vol: 0.3 }),
      opt('alternative', 'ביטול החקיקה השנויה במחלוקת', 'נסיגה.', { economy: -10 }, [fx('publicTrust', 0.5, 'הקשבה'), fx('socialCohesion', 0.5, 'הרגעה')], { resolve: 0.7, vol: 0.3 }),
    ] },
  { id: 'electricity-reform', category: 'economy', title: 'רפורמת חשמל ותעריפים', severity: 'moderate', persistent: false,
    background: 'תעריפי החשמל עולים ומחסור בהספק מאיים בקיץ.', development: 'חברת החשמל מבקשת תוספת.',
    actors: ['likud', 'beyachad', 'democrats'], interests: 'צרכנים מול השקעות.', publicImplications: 'חשבונות משק הבית.', outcomes: ['רפורמה', 'האשמות'],
    options: [
      opt('firm', 'העלאת תעריף והשקעה בתשתית', 'מימון עצמי.', { economy: 45 }, [fx('infrastructure', 2, 'רשת'), fx('costOfLiving', 0.7, 'תעריפים')], { resolve: 0.65, vol: 0.3 }),
      opt('negotiate', 'פריסת עלות והסכם עם הרגולטור', 'פשרה.', { economy: 10 }, [fx('infrastructure', 1, 'רשת'), fx('costOfLiving', 0.2, 'תעריפים')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'עידוד אנרגיה סולארית ביתית', 'מעבר אנרגטי.', { economy: 15 }, [fx('infrastructure', 1.2, 'ייצור מבוזר'), fx('investment', 1, 'אנרגיה')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'university-funding', category: 'society', title: 'משבר תקציב האוניברסיטאות', severity: 'moderate', persistent: false,
    background: 'רקטורים מזהירים מקיצוצים ומעזיבת חוקרים.', development: 'משרד החינוך מתעקש.',
    actors: ['democrats', 'yashar', 'beyachad'], interests: 'מדע מול תקציב.', publicImplications: 'עתיד המחקר.', outcomes: ['הסכם', 'בריחת מוחות'],
    options: [
      opt('firm', 'קיצוץ והתניית מימון', 'צעד קשה.', { economy: 45 }, [fx('investment', -0.8, 'פגיעה במחקר'), fx('deficit', -0.2, 'חיסכון')], { resolve: 0.5, vol: 0.5 }),
      opt('negotiate', 'תקציב רב-שנתי מוסכם', 'יציבות.', { economy: -15 }, [fx('investment', 0.8, 'מחקר'), fx('deficit', 0.2, 'עלות')], { resolve: 0.8, vol: 0.3 }),
      opt('alternative', 'מענקים למצוינות ולחזרת חוקרים', 'תמריץ.', { economy: -10 }, [fx('investment', 1, 'הון אנושי'), fx('deficit', 0.2, 'עלות')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'periphery-development', category: 'society', title: 'תוכנית פיתוח לפריפריה', severity: 'low', persistent: false,
    background: 'ראשי ערים בפריפריה דורשים השקעה בתעסוקה ותשתיות.', development: 'האוצר מתנגד לתקציב נוסף.',
    actors: ['shas', 'likud', 'democrats'], interests: 'פערים אזוריים.', publicImplications: 'הגירה פנימית.', outcomes: ['תוכנית', 'הזנחה'],
    options: [
      opt('firm', 'תוכנית לאומית לפריפריה', 'השקעה גדולה.', { economy: -35 }, [fx('infrastructure', 2, 'תשתיות'), fx('socialCohesion', 1.5, 'צמצום פערים'), fx('deficit', 0.5, 'עלות')], { resolve: 0.6, vol: 0.3 }),
      opt('negotiate', 'הסכם עם רשויות ויזמים', 'שותפות.', { economy: 10 }, [fx('infrastructure', 1, 'תשתיות'), fx('socialCohesion', 0.8, 'שיתוף')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'תמריצי מס לחברות באזורים', 'תמריץ.', { economy: 35 }, [fx('investment', 1.2, 'תעסוקה'), fx('taxRevenue', -0.2, 'הטבות')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'sports-scandal', category: 'society', title: 'פרשה בספורט הלאומי', severity: 'low', persistent: false,
    background: 'פרשת שחיתות בהתאחדות מערערת אמון ביחס לתקציבי ספורט.', development: 'משרד התרבות והספורט מגיב.',
    actors: ['yashar', 'democrats', 'likud'], interests: 'שקיפות.', publicImplications: 'אמון בגופים ציבוריים.', outcomes: ['רפורמה', 'טיוח'],
    options: [
      opt('firm', 'הקפאת תקציבים וחקירה', 'אכיפה.', { judiciary: 20 }, [fx('publicTrust', 1, 'נחישות')], { resolve: 0.65, vol: 0.3 }),
      opt('negotiate', 'רפורמה בממשל התאגידי בהסכמה', 'הסדרה.', { judiciary: -5 }, [fx('publicTrust', 0.8, 'שקיפות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'העברת פיקוח לגוף עצמאי', 'מנגנון.', { judiciary: -20 }, [fx('publicTrust', 1.2, 'עצמאות')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'ethics-committee', category: 'law', title: 'בקשה להסרת חסינות מח"כ', severity: 'moderate', persistent: false,
    background: 'פרקליט המדינה מבקש להסיר חסינות מחבר כנסת בכיר.', development: 'ועדת הכנסת מתכנסת.',
    actors: ['likud', 'otzma', 'yashar', 'democrats'], interests: 'נבחרים מול חוק.', publicImplications: 'אמון בנבחרים.', outcomes: ['הסרה', 'דחייה'],
    options: [
      opt('firm', 'הצבעה נגד הסרת החסינות', 'הגנה.', { judiciary: 60 }, [fx('publicTrust', -2, 'נתפס כהגנה על נבחרים'), fx('socialCohesion', -0.8, 'קיטוב')], { resolve: 0.5, vol: 0.6 }),
      opt('negotiate', 'הסכמה על הליך מהיר', 'פשרה.', { judiciary: 0 }, [fx('publicTrust', 0.7, 'שוויון')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'הסרת החסינות והרחקה זמנית', 'שקיפות.', { judiciary: -30 }, [fx('publicTrust', 1.5, 'שוויון בפני החוק')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'police-reform', category: 'law', title: 'רפורמה במשטרה ובפיקוד על מפכ"ל', severity: 'moderate', persistent: false,
    background: 'הצעה לשנות את מבנה המשטרה ואת הפיקוד על המפכ"ל.', development: 'מפכ"ל וקצינים מתנגדים.',
    actors: ['otzma', 'yashar', 'democrats', 'likud'], interests: 'שליטה פוליטית מול עצמאות.', publicImplications: 'אמון במשטרה.', outcomes: ['חקיקה', 'משבר'],
    options: [
      opt('firm', 'העברת סמכויות לשר', 'חקיקה.', { security: 60, judiciary: 50 }, [fx('publicTrust', -2, 'חשש מפוליטיזציה'), fx('socialCohesion', -1, 'קיטוב')], { resolve: 0.55, vol: 0.65 }),
      opt('negotiate', 'הסדר חצי-עצמאי', 'פשרה.', { judiciary: 10 }, [fx('publicTrust', 0.5, 'איזון')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'ועדה ציבורית לבחינה', 'בלימה.', { judiciary: -20 }, [fx('publicTrust', 1, 'הליך משותף')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'faction-split', category: 'coalition', title: 'סיעה בקואליציה מאיימת בפיצול', severity: 'high', persistent: false,
    background: 'חלק מחברי סיעה בקואליציה מאיימים להתפלג בגלל מחלוקת מדינית.', development: 'היו"ר מנסה למנוע פיצול.',
    actors: ['likud', 'rzp', 'otzma', 'utj'], interests: 'שליטה בסיעה.', publicImplications: 'יציבות הרוב.', outcomes: ['הישארות', 'פיצול'],
    weight: s => 0.3 + s.indicators.coalitionTension / 90,
    options: [
      opt('firm', 'משמעת סיעתית ואזהרות', 'לחץ.', { security: 15 }, [fx('publicTrust', -0.5, 'מתח')], { resolve: 0.5, vol: 0.6 }),
      opt('negotiate', 'מענה לדרישות והסכם פנימי', 'הידברות.', {  }, [fx('publicTrust', 0.5, 'פיוס')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'הצעת תפקידים לנוגעים בדבר', 'תמריץ.', {  }, [fx('publicTrust', -0.2, 'שוחד פוליטי')], { resolve: 0.75, vol: 0.3 }),
    ] },
  { id: 'minister-travel-scandal', category: 'coalition', title: 'פרשת הוצאות שר בכיר', severity: 'low', persistent: false,
    background: 'דיווח על הוצאות מופרזות בנסיעות שר מעורר סערה.', development: 'משרד המשפטים בוחן.',
    actors: ['yashar', 'democrats', 'likud'], interests: 'אחריות אישית.', publicImplications: 'אמון.', outcomes: ['הסבר', 'התפטרות'],
    options: [
      opt('firm', 'הגנה על השר', 'תמיכה.', {  }, [fx('publicTrust', -1, 'נתפס כטיוח')], { resolve: 0.5, vol: 0.5 }),
      opt('negotiate', 'בדיקה פנימית ופרסום הנתונים', 'שקיפות.', {  }, [fx('publicTrust', 0.7, 'שקיפות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'הרחקה זמנית של השר', 'אחריות.', {  }, [fx('publicTrust', 1, 'אחריות'), fx('socialCohesion', 0.2, 'הרגעה')], { resolve: 0.65, vol: 0.3 }),
    ] },
]
