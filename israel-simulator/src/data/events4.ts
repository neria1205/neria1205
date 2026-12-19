import type { EffectKey, OptionKind, Stance } from '../types'
import type { EventTemplate } from './events'

type Opt = EventTemplate['options'][number]
const fx = (key: EffectKey, delta: number, reason: string) => ({ key, delta, reason })
function opt(kind: OptionKind, title: string, description: string, stance: Stance, effects: ReturnType<typeof fx>[],
  o: { resolve?: number; vol?: number; fulfills?: string } = {}): Opt {
  return { kind, title, description, stance, effects, resolveChance: o.resolve ?? 0.6, volatility: o.vol ?? 0.3, fulfills: o.fulfills }
}

/** Fourth batch of fictional event templates (invented game material). */

/** Fourth batch of fictional event templates (invented game material). */
export const EVENT_BATCH_4: EventTemplate[] = [
  { id: 'border-fence', category: 'security', title: 'שדרוג מערך הגנה בגבולות', severity: 'moderate', persistent: false,
    background: 'דוח צבאי מצביע על חולשות בגדרות ובחישה בגבול הדרום.', development: 'תקציב נדרש לשדרוג.',
    actors: ['yashar', 'likud', 'rzp'], interests: 'ביטחון גבולות.', publicImplications: 'תחושת ביטחון בפריפריה.', outcomes: ['שדרוג', 'דחייה'],
    options: [
      opt('firm', 'שדרוג מלא מיידי', 'פרויקט מהיר.', { security: 60, economy: -30 }, [fx('securityCondition', 3, 'גבול מוגן'), fx('deficit', 0.5, 'עלות גבוהה')], { resolve: 0.65, vol: 0.3 }),
      opt('negotiate', 'שדרוג בשלבים בשיתוף הצבא', 'פריסה.', { security: 25 }, [fx('securityCondition', 1.5, 'שיפור הדרגתי'), fx('deficit', 0.2, 'עלות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'חיישנים וטכנולוגיה במקום גדר', 'פתרון טכנולוגי.', { security: 20, economy: 25 }, [fx('securityCondition', 1.2, 'ניטור'), fx('investment', 1, 'טכנולוגיה')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'reserve-compensation', category: 'security', title: 'פיצוי למשרתי מילואים', severity: 'moderate', persistent: false,
    background: 'חיילי מילואים מדווחים על פגיעה בפרנסה ודורשים פיצוי מורחב.', development: 'ארגוני מילואימניקים מאיימים במחאה.',
    actors: ['beiteinu', 'yashar', 'democrats'], interests: 'צדק חלוקתי.', publicImplications: 'סולידריות חברתית.', outcomes: ['פיצוי', 'מחאה'],
    options: [
      opt('firm', 'פיצוי רחב ובמימון ממשלתי', 'מענק משמעותי.', { economy: -40 }, [fx('socialCohesion', 2, 'הכרה בנטל'), fx('deficit', 0.5, 'עלות')], { resolve: 0.7, vol: 0.3 }),
      opt('negotiate', 'מתווה הדרגתי עם ארגוני המילואים', 'הסכמה.', { economy: -15 }, [fx('socialCohesion', 1, 'שיתוף'), fx('deficit', 0.2, 'עלות')], { resolve: 0.8, vol: 0.3 }),
      opt('alternative', 'הטבות מס ודיור למשרתים', 'הטבה עקיפה.', { economy: 15 }, [fx('socialCohesion', 0.8, 'הטבות'), fx('taxRevenue', -0.1, 'הטבות מס')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'gulf-normalization', category: 'foreign', title: 'התקדמות לקראת הסכם עם מדינה ערבית נוספת', severity: 'high', persistent: false,
    background: 'מדינה ערבית מציעה הסכם שלום תמורת צעדים מדיניים.', development: 'שותפי הקואליציה מתנגדים לחלק מהתנאים.',
    actors: ['rzp', 'otzma', 'yashar', 'beyachad'], interests: 'שלום מול אידיאולוגיה.', publicImplications: 'תקווה מול חשש.', outcomes: ['הסכם', 'נסיגה'],
    weight: s => 0.4 + (60 - Math.min(60, s.indicators.intlRelations)) / 60,
    options: [
      opt('firm', 'קבלת ההסכם בתנאים הנוכחיים', 'חתימה.', { security: -20 }, [fx('intlRelations', 5, 'הסכם שלום'), fx('investment', 2, 'שווקים'), fx('socialCohesion', -1, 'התנגדות')], { resolve: 0.55, vol: 0.55 }),
      opt('negotiate', 'משא ומתן על התנאים', 'שיפור התנאים.', { security: 10 }, [fx('intlRelations', 2.5, 'מגעים'), fx('investment', 1, 'ציפיות')], { resolve: 0.65, vol: 0.3 }),
      opt('alternative', 'הסכמי שיתוף פעולה כלכלי בלבד', 'צעד חלקי.', { economy: 30 }, [fx('intlRelations', 1.5, 'שיתוף'), fx('investment', 1.5, 'שיתוף כלכלי')], { resolve: 0.7, vol: 0.3 }),
    ] },
  { id: 'energy-gas', category: 'economy', title: 'מחלוקת על הפקת גז ויצוא אנרגיה', severity: 'moderate', persistent: false,
    background: 'עסקת יצוא גז מעוררת ויכוח על מחירים ועתודות.', development: 'החברות והאוצר מחלוקים.',
    actors: ['likud', 'beyachad', 'democrats'], interests: 'הכנסות מול עתודות.', publicImplications: 'מחיר חשמל וביטחון אנרגטי.', outcomes: ['הסכם', 'עיכוב'],
    options: [
      opt('firm', 'אישור יצוא רחב', 'יצוא מוגבר.', { economy: 60 }, [fx('taxRevenue', 0.4, 'תמלוגים'), fx('investment', 2, 'השקעות'), fx('costOfLiving', 0.3, 'חשש ממחירים')], { resolve: 0.7, vol: 0.3 }),
      opt('negotiate', 'יצוא מוגבל עם שמירת עתודות', 'פשרה.', { economy: 20 }, [fx('taxRevenue', 0.2, 'תמלוגים'), fx('investment', 1, 'השקעות')], { resolve: 0.8, vol: 0.3 }),
      opt('alternative', 'השקעה באנרגיה מתחדשת', 'מעבר אנרגטי.', { economy: -10 }, [fx('infrastructure', 1.5, 'תשתית'), fx('investment', 1.5, 'אנרגיה ירוקה'), fx('deficit', 0.2, 'עלות')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'startup-exodus', category: 'economy', title: 'חשש מבריחת חברות הייטק', severity: 'high', persistent: false,
    background: 'חברות הייטק מדווחות על העברת פעילות לחו"ל בשל אי-ודאות.', development: 'התאחדות התעשיות דורשת צעדים.',
    actors: ['beyachad', 'likud', 'yashar'], interests: 'צמיחה מול סדר עדיפויות.', publicImplications: 'תעסוקה ויצוא.', outcomes: ['שמירה', 'בריחה'],
    weight: s => 0.5 + Math.max(0, 60 - s.indicators.economyCondition) / 40,
    options: [
      opt('firm', 'הטבות מס רחבות להייטק', 'תמריץ.', { economy: 70 }, [fx('investment', 3, 'הטבות'), fx('taxRevenue', -0.3, 'הטבות מס'), fx('socialCohesion', -0.5, 'ביקורת על העדפה')], { resolve: 0.65, vol: 0.3 }),
      opt('negotiate', 'שיחות עם התעשייה על חבילה', 'מתווה.', { economy: 30 }, [fx('investment', 2, 'תיאום'), fx('taxRevenue', -0.1, 'הטבות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'השקעה בחינוך טכנולוגי ובתשתיות', 'פתרון ארוך טווח.', { economy: 10 }, [fx('investment', 1.5, 'כוח אדם'), fx('infrastructure', 1, 'תשתיות'), fx('deficit', 0.2, 'עלות')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'public-transport', category: 'economy', title: 'משבר התחבורה הציבורית', severity: 'low', persistent: false,
    background: 'תקלות ועיכובים בתחבורה הציבורית מביאים להתמרמרות.', development: 'משרד התחבורה מבקש תקציב.',
    actors: ['likud', 'democrats', 'shas'], interests: 'תחבורה מול תקציב.', publicImplications: 'איכות חיים ופריון.', outcomes: ['שיפור', 'הידרדרות'],
    options: [
      opt('firm', 'תוכנית חירום לרכבות ואוטובוסים', 'השקעה מיידית.', { economy: -35 }, [fx('infrastructure', 2.5, 'שיפור'), fx('deficit', 0.4, 'עלות')], { resolve: 0.65, vol: 0.3 }),
      opt('negotiate', 'הסכם עם מפעילים ורשויות', 'תיאום.', { economy: -5 }, [fx('infrastructure', 1.2, 'שיפור הדרגתי'), fx('socialCohesion', 0.5, 'שיתוף')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'הפרטה חלקית של קווים', 'תחרות.', { economy: 45 }, [fx('infrastructure', 1, 'תחרות'), fx('investment', 1, 'משקיעים')], { resolve: 0.5, vol: 0.3 }),
    ] },
  { id: 'cost-cartels', category: 'economy', title: 'חקירת קרטלים בשוק המזון', severity: 'moderate', persistent: false,
    background: 'דוח חושף תיאום מחירים בין יצרנים וקמעונאים.', development: 'רשות התחרות מבקשת סמכויות.',
    actors: ['democrats', 'beyachad', 'yashar'], interests: 'צרכנים מול תעשיינים.', publicImplications: 'יוקר מחיה.', outcomes: ['אכיפה', 'הדחקה'],
    options: [
      opt('firm', 'אכיפה קשוחה וקנסות כבדים', 'הרתעה.', { economy: -45 }, [fx('costOfLiving', -1.2, 'תחרות'), fx('publicTrust', 1, 'הגנה על הצרכן'), fx('investment', -0.5, 'פגיעה ביצרנים')], { resolve: 0.65, vol: 0.3 }),
      opt('negotiate', 'הסכם פשרה והפחתת מחירים', 'הסדר.', { economy: 0 }, [fx('costOfLiving', -0.6, 'הפחתות'), fx('publicTrust', 0.5, 'פשרה')], { resolve: 0.8, vol: 0.3 }),
      opt('alternative', 'פתיחת היבוא ותחרות', 'פתיחה.', { economy: 50 }, [fx('costOfLiving', -1, 'יבוא'), fx('socialCohesion', -0.5, 'פגיעה ביצרנים')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'kashrut-reform', category: 'religion', title: 'רפורמה בכשרות', severity: 'low', persistent: false,
    background: 'הצעה לפתוח את שוק ההשגחה לתחרות.', development: 'הרבנות מתנגדת.',
    actors: ['shas', 'utj', 'beiteinu', 'beyachad'], interests: 'מונופול דתי מול תחרות.', publicImplications: 'מחירים ושירות.', outcomes: ['רפורמה', 'סטטוס קוו'],
    options: [
      opt('firm', 'פתיחת שוק הכשרות', 'תחרות.', { religion: -55, economy: 40 }, [fx('costOfLiving', -0.4, 'תחרות'), fx('socialCohesion', -1, 'מחאה')], { resolve: 0.5, vol: 0.55 }),
      opt('negotiate', 'מתווה הדרגתי', 'פשרה.', { religion: -10 }, [fx('costOfLiving', -0.2, 'שקיפות'), fx('socialCohesion', 0.3, 'שיתוף')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'שיפור שקיפות בפיקוח', 'שקיפות.', { religion: 5 }, [fx('publicTrust', 0.5, 'שקיפות')], { resolve: 0.7, vol: 0.3 }),
    ] },
  { id: 'school-core', category: 'society', title: 'תוכנית ליבה בחינוך', severity: 'moderate', persistent: false,
    background: 'דוח מדגיש פערים בלימודי הליבה.', development: 'משרד החינוך מבקש להתנות מימון.',
    actors: ['yashar', 'utj', 'democrats', 'beiteinu'], interests: 'חינוך מול אוטונומיה.', publicImplications: 'עתיד הדור הבא.', outcomes: ['הסכמה', 'מחלוקת'],
    options: [
      opt('firm', 'התניית מימון בלימודי ליבה', 'אכיפה.', { religion: -45 }, [fx('socialCohesion', -1, 'מתח'), fx('investment', 0.5, 'כוח אדם איכותי')], { resolve: 0.5, vol: 0.5 }),
      opt('negotiate', 'מתווה הדרגתי עם מוסדות החינוך', 'הסכמה.', { religion: -5 }, [fx('socialCohesion', 0.5, 'שיתוף'), fx('investment', 0.3, 'שיפור')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'תמריצים למוסדות המעוניינים', 'עידוד.', { economy: 20 }, [fx('investment', 0.6, 'שיפור'), fx('deficit', 0.1, 'עלות')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'housing-protest', category: 'society', title: 'מחאת דיור של צעירים', severity: 'moderate', persistent: false,
    background: 'צעירים מפגינים נגד מחירי הדיור והשכירות.', development: 'המחאה מתרחבת.',
    actors: ['democrats', 'beyachad', 'yashar'], interests: 'מחירים מול שוק.', publicImplications: 'יוקר הדיור.', outcomes: ['פתרון', 'מחאה'],
    weight: s => 0.4 + Math.max(0, 60 - s.indicators.publicSupport) / 60,
    options: [
      opt('firm', 'תוכנית בנייה לאומית גדולה', 'האצה.', { economy: -25 }, [fx('housingIndex', -1.5, 'היצע'), fx('deficit', 0.4, 'עלות'), fx('socialCohesion', 1, 'מענה')], { resolve: 0.6, vol: 0.3 }),
      opt('negotiate', 'מו"מ עם יזמים ורשויות', 'שותפות.', { economy: 10 }, [fx('housingIndex', -0.8, 'פשרה'), fx('socialCohesion', 0.5, 'שיתוף')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'סיוע בהון עצמי לזוגות צעירים', 'סיוע.', { economy: -10 }, [fx('housingIndex', 0.3, 'ביקוש'), fx('socialCohesion', 0.8, 'סיוע'), fx('deficit', 0.2, 'עלות')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'hospital-crisis', category: 'society', title: 'משבר עומס בבתי החולים', severity: 'high', persistent: false,
    background: 'בתי החולים מדווחים על עומס חריג ומחסור באחיות.', development: 'מערכת הבריאות מבקשת תוספת.',
    actors: ['shas', 'democrats', 'yashar'], interests: 'בריאות מול תקציב.', publicImplications: 'איכות הטיפול.', outcomes: ['שיפור', 'החמרה'],
    weight: s => 0.5 + Math.max(0, 55 - s.indicators.healthcare) / 25,
    options: [
      opt('firm', 'תוספת תקציב וגיוס כוח אדם', 'השקעה.', { economy: -45 }, [fx('healthcare', 3, 'מימון'), fx('deficit', 0.5, 'עלות')], { resolve: 0.65, vol: 0.3 }),
      opt('negotiate', 'הסכם עם ארגוני העובדים', 'פשרה.', { economy: -15 }, [fx('healthcare', 1.5, 'שיפור'), fx('socialCohesion', 0.5, 'שיתוף'), fx('deficit', 0.2, 'עלות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'הגברת שירותי הבריאות הקהילתיים והדיגיטליים', 'פיזור עומס.', { economy: 15 }, [fx('healthcare', 1, 'עומס מופחת'), fx('investment', 0.5, 'טכנולוגיה')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'media-regulation', category: 'law', title: 'הצעת חוק לרגולציית תקשורת', severity: 'moderate', persistent: false,
    background: 'הצעה לשינוי הפיקוח על שידורים וערוצים.', development: 'התקשורת מזהירה מפגיעה בחופש העיתונות.',
    actors: ['likud', 'otzma', 'democrats', 'yashar'], interests: 'חופש מול שליטה.', publicImplications: 'אמון בתקשורת.', outcomes: ['חקיקה', 'בלימה'],
    options: [
      opt('firm', 'קידום החוק במלואו', 'הכרעה בכוח הרוב.', { judiciary: 70 }, [fx('publicTrust', -2, 'חשש לחופש העיתונות'), fx('socialCohesion', -1.5, 'קיטוב'), fx('intlRelations', -1, 'ביקורת')], { resolve: 0.55, vol: 0.6 }),
      opt('negotiate', 'החוק בנוסח מוסכם', 'פשרה.', { judiciary: 10 }, [fx('publicTrust', 0.5, 'איזון')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'הקפאה ובחינה ציבורית', 'בלימה.', { judiciary: -25 }, [fx('publicTrust', 1, 'שקיפות')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'privacy-law', category: 'law', title: 'חוק הגנת הפרטיות והמעקב', severity: 'moderate', persistent: false,
    background: 'הצעה להרחבת סמכויות מעקב של גורמי הביטחון.', development: 'ארגוני זכויות אדם מתנגדים.',
    actors: ['yashar', 'democrats', 'likud'], interests: 'ביטחון מול פרטיות.', publicImplications: 'אמון הציבור בשלטון.', outcomes: ['חקיקה', 'מתן סייגים'],
    options: [
      opt('firm', 'הרחבת הסמכויות', 'יותר כלים.', { security: 70, judiciary: 30 }, [fx('securityCondition', 2, 'יכולת מניעה'), fx('publicTrust', -1.5, 'חשש מפגיעה בפרטיות')], { resolve: 0.6, vol: 0.5 }),
      opt('negotiate', 'סמכויות בפיקוח שיפוטי', 'פשרה.', { security: 25, judiciary: -20 }, [fx('securityCondition', 1, 'יכולת'), fx('publicTrust', 0.3, 'פיקוח')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'דחיית ההצעה והסדרה בחוק בסיסי', 'בלימה.', { judiciary: -35 }, [fx('publicTrust', 1, 'הגנה על זכויות'), fx('securityCondition', -0.5, 'פחות כלים')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'coalition-agreement-breach', category: 'coalition', title: 'האשמות בהפרת הסכם קואליציוני', severity: 'high', persistent: false,
    background: 'שותף טוען שהסכם הקואליציה הופר ומאיים בפרישה.', development: 'יו"ר הקואליציה מנסה לפייס.',
    actors: ['likud', 'utj', 'shas', 'rzp'], interests: 'אמון בין שותפים.', publicImplications: 'יציבות הממשלה.', outcomes: ['פיוס', 'פרישה'],
    weight: s => 0.3 + s.indicators.coalitionTension / 90,
    options: [
      opt('firm', 'דחיית הטענות', 'הכחשה.', {  }, [fx('publicTrust', -0.3, 'מתח פנימי')], { resolve: 0.45, vol: 0.6 }),
      opt('negotiate', 'מפגש ראשי הסיעות ותיקון ההסכם', 'פיוס.', {  }, [fx('publicTrust', 0.5, 'יציבות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'הקמת מנגנון בוררות קבוע', 'מנגנון.', {  }, [fx('publicTrust', 0.5, 'מנגנון')], { resolve: 0.7, vol: 0.3 }),
    ] },
  { id: 'opposition-boycott', category: 'coalition', title: 'האופוזיציה מחרימה את דיוני הכנסת', severity: 'low', persistent: false,
    background: 'האופוזיציה פוסלת השתתפות בדיונים במחאה על התנהלות הקואליציה.', development: 'יו"ר הכנסת בלחץ.',
    actors: ['yashar', 'democrats', 'likud'], interests: 'לגיטימציה מול כוח.', publicImplications: 'תחושת קיפאון.', outcomes: ['חזרה לשולחן', 'החרפה'],
    options: [
      opt('firm', 'המשך החקיקה ללא האופוזיציה', 'התעלמות.', { security: 10 }, [fx('publicTrust', -1, 'חשש מחקיקה חד-צדדית')], { resolve: 0.5, vol: 0.5 }),
      opt('negotiate', 'פגישת ראשי המחנות לחידוש הדיאלוג', 'דיאלוג.', {  }, [fx('publicTrust', 1, 'שיח')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'רפורמה בנוהלי הכנסת', 'שינוי כללים.', {  }, [fx('publicTrust', 0.5, 'הוגנות')], { resolve: 0.6, vol: 0.3 }),
    ] },
]
