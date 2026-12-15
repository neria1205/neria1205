import type { EffectKey, OptionKind, Stance } from '../types'
import type { EventTemplate } from './events'

type Opt = EventTemplate['options'][number]
const fx = (key: EffectKey, delta: number, reason: string) => ({ key, delta, reason })
function opt(kind: OptionKind, title: string, description: string, stance: Stance, effects: ReturnType<typeof fx>[],
  o: { resolve?: number; vol?: number; fulfills?: string } = {}): Opt {
  return { kind, title, description, stance, effects, resolveChance: o.resolve ?? 0.6, volatility: o.vol ?? 0.3, fulfills: o.fulfills }
}

/** Fifth batch of fictional event templates (invented game material). */
export const EVENT_BATCH_5: EventTemplate[] = [
  { id: 'hostage-deal', category: 'security', title: 'מו"מ על עסקת שחרור חטופים', severity: 'critical', persistent: false,
    background: 'מתווה עסקה מונח על השולחן; שותפים בקואליציה מאיימים בפרישה אם יאושר.', development: 'הקבינט נדרש להכריע.',
    actors: ['rzp', 'otzma', 'yashar', 'likud'], interests: 'חיי אדם מול מחיר ביטחוני.', publicImplications: 'רגש ציבורי עז.', outcomes: ['עסקה', 'כישלון'],
    options: [
      opt('firm', 'אישור העסקה', 'הכרעה.', { security: -30 }, [fx('socialCohesion', 2, 'הקלה ציבורית'), fx('securityCondition', -1, 'מחיר ביטחוני'), fx('intlRelations', 2, 'הערכה בינלאומית')], { resolve: 0.6, vol: 0.6 }),
      opt('negotiate', 'משא ומתן להרחבת התנאים', 'שיפור תנאים.', { security: 10 }, [fx('socialCohesion', 0.8, 'תקווה'), fx('intlRelations', 1, 'תיווך')], { resolve: 0.6, vol: 0.5 }),
      opt('alternative', 'פעולה צבאית ממוקדת', 'אופציה צבאית.', { security: 70 }, [fx('securityCondition', 1, 'לחץ'), fx('socialCohesion', -1, 'סיכון'), fx('intlRelations', -1, 'ביקורת')], { resolve: 0.4, vol: 0.7 }),
    ] },
  { id: 'northern-evacuees', category: 'security', title: 'שיקום יישובי הצפון', severity: 'high', persistent: false,
    background: 'תושבים שפונו דורשים שיקום וביטחון לפני שובם.', development: 'משרד הביטחון והאוצר חלוקים.',
    actors: ['yashar', 'likud', 'democrats'], interests: 'ביטחון ושיקום.', publicImplications: 'שיבה לבתים.', outcomes: ['שיקום', 'עיכוב'],
    options: [
      opt('firm', 'תוכנית שיקום מלאה ומענקים', 'השקעה גדולה.', { economy: -40 }, [fx('infrastructure', 2, 'שיקום'), fx('socialCohesion', 1.5, 'הכרה'), fx('deficit', 0.5, 'עלות')], { resolve: 0.65, vol: 0.3 }),
      opt('negotiate', 'הסכם עם הרשויות המקומיות', 'תיאום.', { economy: -10 }, [fx('infrastructure', 1, 'שיקום'), fx('socialCohesion', 0.8, 'שיתוף'), fx('deficit', 0.2, 'עלות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'תמריצי מס לעסקים בצפון', 'עידוד.', { economy: 25 }, [fx('investment', 1, 'עסקים'), fx('taxRevenue', -0.1, 'הטבות')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'arms-embargo', category: 'foreign', title: 'איום באמברגו נשק', severity: 'high', persistent: false,
    background: 'בעלת ברית מאיימת להגביל משלוחי נשק בעקבות ביקורת על מדיניות.', development: 'משרד החוץ והביטחון נדרשים לתגובה.',
    actors: ['yashar', 'likud', 'rzp'], interests: 'עצמאות מול תלות.', publicImplications: 'פגיעה ביכולת צבאית.', outcomes: ['הסדר', 'אמברגו'],
    options: [
      opt('firm', 'דחיית הדרישות פומבית', 'עמדה נוקשה.', { security: 70 }, [fx('intlRelations', -3, 'עימות'), fx('securityCondition', -1, 'סיכון אספקה')], { resolve: 0.4, vol: 0.6 }),
      opt('negotiate', 'הידברות והתחייבויות מוגבלות', 'פשרה.', { security: 0 }, [fx('intlRelations', 2, 'הידברות'), fx('securityCondition', 0.5, 'אספקה')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'פיתוח ייצור עצמי ושיתופי פעולה חלופיים', 'גיוון.', { security: 20, economy: 15 }, [fx('securityCondition', 1, 'עצמאות'), fx('investment', 1, 'תעשייה'), fx('deficit', 0.3, 'עלות')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'eu-trade-dispute', category: 'foreign', title: 'מחלוקת סחר עם האיחוד האירופי', severity: 'moderate', persistent: false,
    background: 'האיחוד מאיים בהגבלות סחר על רקע מדיניות ישראל.', development: 'יצואנים חוששים.',
    actors: ['beyachad', 'yashar', 'likud'], interests: 'סחר מול ריבונות.', publicImplications: 'יצוא ותעסוקה.', outcomes: ['הסדר', 'סנקציות'],
    options: [
      opt('firm', 'תגובה חריפה והצהרת עצמאות', 'עימות.', { security: 50 }, [fx('intlRelations', -3, 'עימות'), fx('investment', -1, 'חשש מסחר')], { resolve: 0.45, vol: 0.6 }),
      opt('negotiate', 'משלחת למשא ומתן', 'הידברות.', {  }, [fx('intlRelations', 2, 'הידברות'), fx('investment', 1, 'ודאות')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'גיוון שווקי יצוא', 'אסיה ואמריקה.', { economy: 30 }, [fx('investment', 1.5, 'שווקים'), fx('intlRelations', 0.5, 'גיוון')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'tourism-slump', category: 'economy', title: 'משבר בענף התיירות', severity: 'moderate', persistent: false,
    background: 'ביטולי טיסות ושיעורי תפוסה נמוכים פוגעים במלונאות.', development: 'ענף התיירות דורש סיוע.',
    actors: ['beyachad', 'likud', 'democrats'], interests: 'סיוע מול תקציב.', publicImplications: 'תעסוקה בענף.', outcomes: ['סיוע', 'קריסה'],
    options: [
      opt('firm', 'חבילת סיוע לענף', 'מענקים.', { economy: -35 }, [fx('unemployment', -0.1, 'שמירת מקומות עבודה'), fx('deficit', 0.4, 'עלות')], { resolve: 0.7, vol: 0.3 }),
      opt('negotiate', 'הסכם עם חברות תעופה ומלונאים', 'שיתוף.', { economy: 5 }, [fx('investment', 0.8, 'פעילות'), fx('intlRelations', 0.5, 'קשרים')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'קמפיין תיירות בינלאומי', 'שיווק.', { economy: 20 }, [fx('investment', 1, 'תיירות'), fx('intlRelations', 0.8, 'תדמית'), fx('deficit', 0.2, 'עלות')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'inflation-spike', category: 'economy', title: 'זינוק באינפלציה', severity: 'high', persistent: false,
    background: 'מדד המחירים עולה בקצב מהיר; הבנק המרכזי שוקל העלאת ריבית.', development: 'האוצר והבנק חלוקים.',
    actors: ['beyachad', 'democrats', 'likud'], interests: 'מחירים מול צמיחה.', publicImplications: 'יוקר המחיה.', outcomes: ['ריסון', 'החרפה'],
    weight: s => 0.4 + Math.max(0, 60 - s.indicators.economyCondition) / 40,
    options: [
      opt('firm', 'צעדי צנע והעלאת ריבית', 'ריסון.', { economy: 55 }, [fx('costOfLiving', -1.2, 'ריסון מחירים'), fx('gdpGrowth', -0.2, 'האטה'), fx('socialCohesion', -0.8, 'פגיעה במשקי בית')], { resolve: 0.6, vol: 0.5 }),
      opt('negotiate', 'הסכם מחירים עם יצרנים', 'פשרה.', { economy: -5 }, [fx('costOfLiving', -0.6, 'הפחתות'), fx('socialCohesion', 0.4, 'שיתוף')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'סבסוד מוצרי יסוד', 'הקלה.', { economy: -35 }, [fx('costOfLiving', -0.8, 'סבסוד'), fx('deficit', 0.5, 'עלות')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'water-shortage', category: 'economy', title: 'מחסור במים וקיצוב', severity: 'moderate', persistent: false,
    background: 'עונת בצורת פוגעת במאגרים.', development: 'רשות המים מציעה קיצוב.',
    actors: ['likud', 'yashar', 'democrats'], interests: 'חקלאות מול צריכה ביתית.', publicImplications: 'איכות חיים.', outcomes: ['הסדרה', 'משבר'],
    options: [
      opt('firm', 'קיצוב והעלאת תעריפים', 'צעד קשה.', { economy: 30 }, [fx('infrastructure', 0.5, 'ניהול'), fx('socialCohesion', -1, 'מחאה'), fx('costOfLiving', 0.3, 'תעריפים')], { resolve: 0.6, vol: 0.3 }),
      opt('negotiate', 'הסכם צריכה עם רשויות וחקלאים', 'שיתוף.', { economy: 0 }, [fx('infrastructure', 0.7, 'חיסכון'), fx('socialCohesion', 0.3, 'שיתוף')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'הקמת מתקני התפלה', 'השקעה.', { economy: -25 }, [fx('infrastructure', 2, 'התפלה'), fx('deficit', 0.4, 'עלות')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'daycare-reform', category: 'society', title: 'רפורמה במעונות יום', severity: 'low', persistent: false,
    background: 'הורים צעירים מתלוננים על מחסור ויוקר במעונות.', development: 'משרד העבודה מציע סבסוד.',
    actors: ['democrats', 'yashar', 'shas'], interests: 'תעסוקת נשים ומשפחות.', publicImplications: 'עול הורים.', outcomes: ['הרחבה', 'מחסור'],
    options: [
      opt('firm', 'סבסוד ובנייה של מעונות', 'השקעה.', { economy: -35 }, [fx('unemployment', -0.1, 'תעסוקה'), fx('socialCohesion', 1, 'תמיכה'), fx('deficit', 0.3, 'עלות')], { resolve: 0.65, vol: 0.3 }),
      opt('negotiate', 'שותפות עם רשויות ופרטיים', 'חלוקת נטל.', { economy: -5 }, [fx('socialCohesion', 0.6, 'שיפור'), fx('deficit', 0.1, 'עלות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'הטבות מס להורים', 'תמיכה עקיפה.', { economy: 20 }, [fx('socialCohesion', 0.5, 'הטבה'), fx('taxRevenue', -0.1, 'הטבות')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'disability-allowance', category: 'society', title: 'מחאת אנשים עם מוגבלות על קצבאות', severity: 'moderate', persistent: false,
    background: 'אנשים עם מוגבלות חוסמים כבישים בדרישה להעלאת קצבה.', development: 'משרד האוצר מתנגד.',
    actors: ['democrats', 'shas', 'utj'], interests: 'צדק חברתי מול תקציב.', publicImplications: 'סולידריות.', outcomes: ['הסכמה', 'החרפה'],
    options: [
      opt('firm', 'דחיית הדרישה', 'שמירת התקציב.', { economy: 50 }, [fx('socialCohesion', -1.5, 'מחאה'), fx('publicTrust', -1, 'ביקורת')], { resolve: 0.45, vol: 0.5 }),
      opt('negotiate', 'הסכם להעלאה מדורגת', 'פשרה.', { economy: -20 }, [fx('socialCohesion', 1, 'הסכם'), fx('deficit', 0.3, 'עלות')], { resolve: 0.8, vol: 0.3 }),
      opt('alternative', 'רפורמה בשירותי הנגישות והתעסוקה', 'שינוי מבני.', { economy: -10 }, [fx('socialCohesion', 0.8, 'שילוב'), fx('unemployment', -0.1, 'תעסוקה')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'election-law', category: 'law', title: 'הצעת חוק בחירות ואחוז החסימה', severity: 'moderate', persistent: false,
    background: 'הצעה לשנות את אחוז החסימה ושיטת הבחירות.', development: 'מפלגות קטנות מזהירות מפני הכחדה.',
    actors: ['likud', 'beyachad', 'democrats', 'otzma'], interests: 'ייצוג מול יציבות.', publicImplications: 'עתיד המערכת הפוליטית.', outcomes: ['חקיקה', 'בלימה'],
    options: [
      opt('firm', 'העלאת אחוז החסימה', 'צעד נוקשה.', { judiciary: 40 }, [fx('publicTrust', -0.5, 'חשש ממניעים פוליטיים'), fx('socialCohesion', -0.8, 'פגיעה בייצוג')], { resolve: 0.55, vol: 0.6 }),
      opt('negotiate', 'פשרה על שינוי מתון', 'הסכמה.', { judiciary: 0 }, [fx('publicTrust', 0.4, 'איזון')], { resolve: 0.65, vol: 0.3 }),
      opt('alternative', 'דחייה ובחינה ציבורית', 'בלימה.', { judiciary: -20 }, [fx('publicTrust', 0.8, 'שקיפות')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'basic-law-legislation', category: 'law', title: 'חקיקת חוק יסוד חדש', severity: 'high', persistent: false,
    background: 'הצעה לחוק יסוד שישנה את היחסים בין הרשויות.', development: 'שותפים והאופוזיציה חלוקים.',
    actors: ['likud', 'rzp', 'democrats', 'yashar'], interests: 'חוקה מול רוב.', publicImplications: 'מחלוקת עמוקה.', outcomes: ['חקיקה', 'סערה'],
    options: [
      opt('firm', 'העברה במהירות ברוב קואליציוני', 'הכרעה.', { judiciary: 80 }, [fx('publicTrust', -2.5, 'חקיקה חד-צדדית'), fx('socialCohesion', -2, 'קיטוב')], { resolve: 0.55, vol: 0.7 }),
      opt('negotiate', 'משא ומתן על נוסח מוסכם', 'הסכמה רחבה.', { judiciary: 15 }, [fx('publicTrust', 1, 'שיתוף'), fx('socialCohesion', 0.8, 'פחות קיטוב')], { resolve: 0.55, vol: 0.4 }),
      opt('alternative', 'הקפאה והקמת ועדה ציבורית', 'בלימה.', { judiciary: -20 }, [fx('publicTrust', 1, 'הליך משותף')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'state-comptroller', category: 'law', title: 'דוח מבקר המדינה על הממשלה', severity: 'moderate', persistent: false,
    background: 'דוח חושף כשלים בהתנהלות משרדי ממשלה.', development: 'האופוזיציה דורשת התפטרות.',
    actors: ['yashar', 'democrats', 'likud'], interests: 'אחריות.', publicImplications: 'אמון הציבור.', outcomes: ['תיקון', 'הדחקה'],
    options: [
      opt('firm', 'דחיית הממצאים כמוטים', 'התגוננות.', { judiciary: 30 }, [fx('publicTrust', -1.5, 'נתפס כהתחמקות')], { resolve: 0.5, vol: 0.5 }),
      opt('negotiate', 'הצהרה על תיקון והקמת צוות', 'אחריות.', { judiciary: -10 }, [fx('publicTrust', 1, 'אחריות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'פיטורי הגורמים האחראים', 'מעשה.', { judiciary: -20 }, [fx('publicTrust', 1.5, 'אחריות אישית'), fx('socialCohesion', 0.3, 'קבלת אחריות')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'coalition-reshuffle', category: 'coalition', title: 'דרישה לרוטציה והחלפת תיקים', severity: 'moderate', persistent: false,
    background: 'שותף דורש חילופי תיקים כמוסכם בהסכם הקואליציוני.', development: 'ראש הממשלה מהסס.',
    actors: ['likud', 'shas', 'utj', 'otzma'], interests: 'כוח ויוקרה.', publicImplications: 'יציבות.', outcomes: ['רוטציה', 'משבר'],
    weight: s => 0.3 + s.indicators.coalitionTension / 100,
    options: [
      opt('firm', 'סירוב ושמירה על המצב', 'עמדה.', {  }, [fx('publicTrust', -0.3, 'חשש ממשבר')], { resolve: 0.5, vol: 0.6 }),
      opt('negotiate', 'חילופי תיקים בהסכמה', 'מימוש ההסכם.', {  }, [fx('publicTrust', 0.4, 'עמידה בהסכם')], { resolve: 0.8, vol: 0.3 }),
      opt('alternative', 'הוספת סגנים ותפקידים', 'פשרה.', {  }, [fx('publicTrust', 0.2, 'הרחבה')], { resolve: 0.7, vol: 0.3 }),
    ] },
  { id: 'knesset-recess', category: 'coalition', title: 'מחלוקת על פגרת הכנסת', severity: 'low', persistent: false,
    background: 'האופוזיציה דורשת לקצר את הפגרה ולדון בעניינים דחופים.', development: 'יו"ר הכנסת בלחץ.',
    actors: ['yashar', 'democrats', 'likud'], interests: 'שליטה בסדר היום.', publicImplications: 'תחושת עבודה.', outcomes: ['הסכמה', 'עימות'],
    options: [
      opt('firm', 'שמירה על הפגרה', 'סירוב.', {  }, [fx('publicTrust', -0.5, 'ביקורת')], { resolve: 0.6, vol: 0.4 }),
      opt('negotiate', 'כינוס דיון מיוחד מצומצם', 'פשרה.', {  }, [fx('publicTrust', 0.4, 'שקיפות')], { resolve: 0.8, vol: 0.3 }),
      opt('alternative', 'כינוס מלא של הכנסת', 'מענה.', {  }, [fx('publicTrust', 0.7, 'אחריות')], { resolve: 0.7, vol: 0.3 }),
    ] },
  { id: 'leadership-primary', category: 'coalition', title: 'תחרות פנימית על ראשות מפלגה', severity: 'moderate', persistent: false,
    background: 'מתחרה מציב אתגר בפריימריז על ראשות המפלגה השלטת.', development: 'האווירה במפלגה מתוחה.',
    actors: ['likud'], interests: 'כוח פנימי.', publicImplications: 'יציבות המפלגה.', outcomes: ['הכרעה', 'פילוג'],
    options: [
      opt('firm', 'תמיכה פומבית ביו"ר המכהן', 'עמדה.', {  }, [fx('publicTrust', -0.3, 'פילוג')], { resolve: 0.5, vol: 0.6 }),
      opt('negotiate', 'הידברות והסכם חלוקת תפקידים', 'פשרה.', {  }, [fx('publicTrust', 0.5, 'אחדות')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'ניטרליות והעברה לוועדה המפלגתית', 'מחוץ לוויכוח.', {  }, [fx('publicTrust', 0.3, 'ניטרליות')], { resolve: 0.7, vol: 0.3 }),
    ] },
]
