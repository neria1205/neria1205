import type { EffectKey, OptionKind, Stance } from '../types'
import type { EventTemplate } from './events'

type Opt = EventTemplate['options'][number]
const fx = (key: EffectKey, delta: number, reason: string) => ({ key, delta, reason })
function opt(kind: OptionKind, title: string, description: string, stance: Stance, effects: ReturnType<typeof fx>[],
  o: { resolve?: number; vol?: number; fulfills?: string } = {}): Opt {
  return { kind, title, description, stance, effects, resolveChance: o.resolve ?? 0.6, volatility: o.vol ?? 0.3, fulfills: o.fulfills }
}

/** Eighth batch of fictional event templates (invented game material). */
export const EVENT_BATCH_8: EventTemplate[] = [
  { id: 'military-procurement', category: 'security', title: 'מכרז רכש ביטחוני שנוי במחלוקת', severity: 'moderate', persistent: false,
    background: 'מכרז לרכש מטוסים וכלי רכב מעורר טענות לניגוד עניינים.', development: 'משרד הביטחון מתגונן.',
    actors: ['likud', 'yashar', 'democrats'], interests: 'מוכנות מול שקיפות.', publicImplications: 'אמון בהוצאות ביטחון.', outcomes: ['אישור', 'ביטול'],
    options: [
      opt('firm', 'אישור המכרז כפי שהוא', 'המשך.', { security: 50 }, [fx('securityCondition', 1.5, 'יכולות'), fx('publicTrust', -0.8, 'חשש לשחיתות'), fx('deficit', 0.4, 'עלות')], { resolve: 0.65, vol: 0.3 }),
      opt('negotiate', 'בדיקה בלתי תלויה ותיקון תנאים', 'שקיפות.', { security: 20 }, [fx('securityCondition', 0.8, 'יכולות'), fx('publicTrust', 0.6, 'שקיפות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'פיצול המכרז וקידום תעשייה מקומית', 'תעשייה.', { economy: 25 }, [fx('investment', 1, 'תעשייה מקומית'), fx('securityCondition', 0.5, 'יכולות')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'naval-incident', category: 'security', title: 'אירוע ימי בים התיכון', severity: 'high', persistent: false,
    background: 'כלי שיט זר מתקרב לשדות הגז והצי מתריע.', development: 'הקבינט מתכנס.',
    actors: ['yashar', 'likud', 'rzp'], interests: 'ריבונות ימית.', publicImplications: 'חשש לביטחון אנרגטי.', outcomes: ['הרחקה', 'הסלמה'],
    options: [
      opt('firm', 'פעולה ימית להרחקת הכלי', 'עוצמה.', { security: 70 }, [fx('securityCondition', 2, 'הרתעה'), fx('intlRelations', -1.5, 'חשש מהסלמה')], { resolve: 0.55, vol: 0.6 }),
      opt('negotiate', 'מגעים דיפלומטיים ובינלאומיים', 'דיפלומטיה.', { security: 10 }, [fx('intlRelations', 1.5, 'תיאום'), fx('securityCondition', 0.5, 'מניעה')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'חיזוק נוכחות הצי והגנה על האסדות', 'הגנה.', { security: 30, economy: -15 }, [fx('securityCondition', 1.5, 'נוכחות'), fx('deficit', 0.3, 'עלות')], { resolve: 0.7, vol: 0.3 }),
    ] },
  { id: 'visa-waiver', category: 'foreign', title: 'פטור מויזה עם מדינה גדולה', severity: 'low', persistent: false,
    background: 'מדינה גדולה שוקלת פטור מויזה לישראלים בתנאים.', development: 'משרד הפנים מבקש התאמות.',
    actors: ['yashar', 'beyachad', 'likud'], interests: 'תיירות מול ביטחון מידע.', publicImplications: 'קלות נסיעה.', outcomes: ['הסכם', 'עיכוב'],
    options: [
      opt('firm', 'קבלת התנאים במלואם', 'מהירות.', { security: -5 }, [fx('intlRelations', 2, 'הסכם'), fx('investment', 0.5, 'תיירות')], { resolve: 0.7, vol: 0.3 }),
      opt('negotiate', 'משא ומתן על שינוי תנאים', 'איזון.', {  }, [fx('intlRelations', 1.2, 'הידברות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'הסכם הדרגתי בשלבים', 'פריסה.', {  }, [fx('intlRelations', 1, 'שיתוף'), fx('investment', 0.3, 'ציפיות')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'currency-swing', category: 'economy', title: 'תנודתיות חדה בשער השקל', severity: 'moderate', persistent: false,
    background: 'התחזקות חדה של השקל פוגעת ביצואנים.', development: 'בנק ישראל שוקל התערבות.',
    actors: ['beyachad', 'likud', 'democrats'], interests: 'יצוא מול כוח קנייה.', publicImplications: 'מחירי יבוא ויצוא.', outcomes: ['התערבות', 'המתנה'],
    options: [
      opt('firm', 'רכישת מט"ח והורדת ריבית', 'התערבות.', { economy: 40 }, [fx('gdpGrowth', 0.15, 'יצוא'), fx('costOfLiving', 0.4, 'יבוא יקר')], { resolve: 0.6, vol: 0.3 }),
      opt('negotiate', 'הידברות עם הבנק המרכזי', 'תיאום.', { economy: 10 }, [fx('investment', 0.5, 'ודאות')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'סיוע ממוקד ליצואנים', 'תמיכה.', { economy: -10 }, [fx('investment', 0.6, 'יצוא'), fx('deficit', 0.2, 'עלות')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'retail-chain-collapse', category: 'economy', title: 'קריסת רשת קמעונאית גדולה', severity: 'moderate', persistent: false,
    background: 'רשת גדולה מכריזה על חדלות פירעון ומאות עובדים בסיכון.', development: 'האוצר מתבקש לסייע.',
    actors: ['democrats', 'shas', 'beyachad'], interests: 'מקומות עבודה מול שוק חופשי.', publicImplications: 'תעסוקה.', outcomes: ['הצלה', 'קריסה'],
    options: [
      opt('firm', 'הצלת הרשת בערבות מדינה', 'התערבות.', { economy: -40 }, [fx('unemployment', -0.15, 'שמירת משרות'), fx('deficit', 0.4, 'עלות')], { resolve: 0.6, vol: 0.3 }),
      opt('negotiate', 'שיקום עם נושים ועובדים', 'הסדר.', { economy: -5 }, [fx('unemployment', -0.05, 'שמירה חלקית'), fx('socialCohesion', 0.4, 'הסכמה')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'קרן הכשרה והסבה לעובדים', 'התאמה.', { economy: 10 }, [fx('unemployment', -0.05, 'הסבה'), fx('investment', 0.3, 'התאמה')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'crypto-regulation', category: 'economy', title: 'הסדרת שוק הקריפטו', severity: 'low', persistent: false,
    background: 'קריסת פלטפורמה מעוררת דרישה לרגולציה.', development: 'רשות ניירות ערך מציעה תקנות.',
    actors: ['beyachad', 'democrats', 'yashar'], interests: 'חדשנות מול הגנת משקיעים.', publicImplications: 'אמון בשוק ההון.', outcomes: ['רגולציה', 'הימנעות'],
    options: [
      opt('firm', 'רגולציה מחמירה ורישוי', 'הגנה.', { economy: -30 }, [fx('publicTrust', 0.8, 'הגנה על משקיעים'), fx('investment', -0.5, 'בריחה')], { resolve: 0.7, vol: 0.3 }),
      opt('negotiate', 'הסדר עצמי בפיקוח', 'שיתוף.', { economy: 10 }, [fx('publicTrust', 0.4, 'פיקוח'), fx('investment', 0.2, 'ודאות')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'ארגז חול רגולטורי לחדשנות', 'עידוד.', { economy: 35 }, [fx('investment', 1, 'חדשנות'), fx('publicTrust', 0.2, 'פיקוח')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'green-transition', category: 'society', title: 'תוכנית לאומית להפחתת פליטות', severity: 'moderate', persistent: false,
    background: 'התחייבות בינלאומית דורשת תוכנית אקלים.', development: 'התעשייה מתנגדת לעלויות.',
    actors: ['democrats', 'yashar', 'beyachad'], interests: 'סביבה מול כלכלה.', publicImplications: 'עתיד ואיכות אוויר.', outcomes: ['תוכנית', 'דחייה'],
    options: [
      opt('firm', 'יעדים מחייבים וקנסות', 'אכיפה.', { economy: -25 }, [fx('infrastructure', 1.5, 'מעבר'), fx('intlRelations', 1.5, 'עמידה בהתחייבות'), fx('investment', -0.4, 'עלויות')], { resolve: 0.6, vol: 0.3 }),
      opt('negotiate', 'תוכנית מדורגת עם התעשייה', 'פשרה.', { economy: 10 }, [fx('infrastructure', 1, 'מעבר'), fx('intlRelations', 0.8, 'התקדמות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'מענקים לטכנולוגיות ירוקות', 'תמריץ.', { economy: 20 }, [fx('investment', 1.2, 'טכנולוגיות ירוקות'), fx('deficit', 0.3, 'עלות')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'housing-for-soldiers', category: 'society', title: 'דיור מוזל למשרתים ולחיילים משוחררים', severity: 'low', persistent: false,
    background: 'הצעה להעניק הטבות דיור מיוחדות למשרתים.', development: 'משרד השיכון מתכנן.',
    actors: ['beiteinu', 'yashar', 'democrats'], interests: 'הוגנות מול תקציב.', publicImplications: 'סולידריות.', outcomes: ['תוכנית', 'דחייה'],
    options: [
      opt('firm', 'מענקי דיור נדיבים', 'הטבה גדולה.', { economy: -35 }, [fx('socialCohesion', 1.5, 'הכרה'), fx('housingIndex', 0.3, 'ביקוש'), fx('deficit', 0.4, 'עלות')], { resolve: 0.7, vol: 0.3 }),
      opt('negotiate', 'מסלול הטבות מותנה בשירות', 'פשרה.', { economy: -10 }, [fx('socialCohesion', 0.8, 'הכרה'), fx('deficit', 0.2, 'עלות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'קרקעות מוזלות לבנייה ייעודית', 'היצע.', { economy: 10 }, [fx('housingIndex', -0.5, 'היצע'), fx('socialCohesion', 0.5, 'הכרה')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'anti-corruption-unit', category: 'law', title: 'הקמת יחידה לאומית נגד שחיתות', severity: 'moderate', persistent: false,
    background: 'הצעה להקים גוף חקירה עצמאי נגד שחיתות שלטונית.', development: 'חלק מהקואליציה מתנגד.',
    actors: ['democrats', 'yashar', 'likud', 'otzma'], interests: 'אחריות מול שליטה.', publicImplications: 'אמון הציבור.', outcomes: ['הקמה', 'בלימה'],
    options: [
      opt('firm', 'הקמת היחידה בעצמאות מלאה', 'הרחבת פיקוח.', { judiciary: -45 }, [fx('publicTrust', 2.5, 'אחריות'), fx('socialCohesion', 0.3, 'אמון')], { resolve: 0.5, vol: 0.6 }),
      opt('negotiate', 'יחידה בפיקוח משותף', 'פשרה.', { judiciary: -10 }, [fx('publicTrust', 1, 'איזון')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'חיזוק הגופים הקיימים', 'שיפור.', { judiciary: 0 }, [fx('publicTrust', 0.6, 'שיפור')], { resolve: 0.7, vol: 0.3 }),
    ] },
  { id: 'court-backlog', category: 'law', title: 'צבר תיקים במערכת המשפט', severity: 'low', persistent: false,
    background: 'צבר תיקים ארוך מעכב משפטים ומייקר הליכים.', development: 'משרד המשפטים מבקש תקציב.',
    actors: ['yashar', 'democrats', 'beyachad'], interests: 'גישה לצדק מול תקציב.', publicImplications: 'איכות שירות.', outcomes: ['תוספת', 'החמרה'],
    options: [
      opt('firm', 'תוספת שופטים ותקציב', 'הרחבה.', { economy: -25 }, [fx('publicTrust', 0.8, 'שיפור'), fx('deficit', 0.3, 'עלות')], { resolve: 0.7, vol: 0.3 }),
      opt('negotiate', 'הידברות עם הלשכה לפישוט הליכים', 'רפורמה.', { judiciary: 10 }, [fx('publicTrust', 0.5, 'פישוט')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'שירותי גישור וטכנולוגיה', 'יעילות.', { economy: 10 }, [fx('publicTrust', 0.4, 'יעילות'), fx('investment', 0.2, 'טכנולוגיה')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'religion-and-state-poll', category: 'religion', title: 'סקר חושף פער בדעת הקהל על דת ומדינה', severity: 'low', persistent: false,
    background: 'סקר מראה רוב לשינוי בתחום דת ומדינה.', development: 'שותפים דתיים מגיבים.',
    actors: ['shas', 'utj', 'beiteinu', 'democrats'], interests: 'סטטוס קוו מול רצון הציבור.', publicImplications: 'דיון ציבורי.', outcomes: ['שינוי', 'סטטוס קוו'],
    options: [
      opt('firm', 'התעלמות מהסקר והמשך הסטטוס קוו', 'עמדה.', { religion: 40 }, [fx('socialCohesion', -0.5, 'תחושת הזנחה')], { resolve: 0.6, vol: 0.3 }),
      opt('negotiate', 'פורום הידברות בין ציבורים', 'דיאלוג.', { religion: -5 }, [fx('socialCohesion', 0.7, 'שיח')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'מתווה שינוי הדרגתי ובדיקה במבחן', 'פיילוט.', { religion: -20 }, [fx('socialCohesion', 0.4, 'ניסוי')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'coalition-whip', category: 'coalition', title: 'הצבעת אמון מתקרבת וקריאה לשמירת משמעת', severity: 'moderate', persistent: false,
    background: 'הצבעה קרובה מחייבת נוכחות ומשמעת מלאה בקואליציה.', development: 'יו"ר הקואליציה לוחץ.',
    actors: ['likud', 'shas', 'utj', 'rzp'], interests: 'רוב בכנסת.', publicImplications: 'יציבות.', outcomes: ['משמעת', 'כשלון'],
    weight: s => 0.3 + s.indicators.coalitionTension / 100,
    options: [
      opt('firm', 'הכרזת הצבעת אמון ושמירת משמעת', 'לחץ.', { security: 10 }, [fx('publicTrust', -0.3, 'לחץ')], { resolve: 0.6, vol: 0.5 }),
      opt('negotiate', 'הסכמות פרטניות עם חברים', 'משא ומתן.', {  }, [fx('publicTrust', 0.3, 'הסכמות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'דחיית ההצבעה', 'זמן.', {  }, [fx('publicTrust', 0.1, 'דחייה')], { resolve: 0.6, vol: 0.3 }),
    ] },
]
