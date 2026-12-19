import type { EffectKey, OptionKind, Stance } from '../types'
import type { EventTemplate } from './events'

type Opt = EventTemplate['options'][number]
const fx = (key: EffectKey, delta: number, reason: string) => ({ key, delta, reason })
function opt(kind: OptionKind, title: string, description: string, stance: Stance, effects: ReturnType<typeof fx>[],
  o: { resolve?: number; vol?: number; fulfills?: string } = {}): Opt {
  return { kind, title, description, stance, effects, resolveChance: o.resolve ?? 0.6, volatility: o.vol ?? 0.3, fulfills: o.fulfills }
}

/** Seventh batch of fictional event templates (invented game material). */
export const EVENT_BATCH_7: EventTemplate[] = [
  { id: 'intel-leak', category: 'security', title: 'דליפת מידע מודיעיני רגיש', severity: 'high', persistent: false,
    background: 'מסמכים מסווגים דלפו לתקשורת הזרה וחשפו מקורות.', development: 'ראש השב"כ מבקש חקירה.',
    actors: ['yashar', 'likud', 'democrats'], interests: 'ביטחון מידע מול חופש הביטוי.', publicImplications: 'אמון בגורמי הביטחון.', outcomes: ['חקירה', 'פגיעה'],
    options: [
      opt('firm', 'חקירה פלילית נרחבת', 'מאמץ אכיפה.', { security: 65, judiciary: 30 }, [fx('securityCondition', 1, 'הגנה על מקורות'), fx('publicTrust', -0.5, 'חשש מרדיפה')], { resolve: 0.55, vol: 0.5 }),
      opt('negotiate', 'תחקיר פנימי ותיקון נהלים', 'תיקון.', { security: 20 }, [fx('securityCondition', 0.8, 'נהלים'), fx('publicTrust', 0.3, 'שקיפות')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'חיזוק הגנת מידע וטכנולוגיה', 'מניעה.', { security: 15, economy: -10 }, [fx('securityCondition', 1, 'הגנה'), fx('investment', 0.4, 'טכנולוגיה')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'cross-border-smuggling', category: 'security', title: 'הברחות נשק בגבול הירדני', severity: 'moderate', persistent: false,
    background: 'גידול בהברחות נשק ובסמים מגבול המזרח.', development: 'צה"ל מבקש תגבור.',
    actors: ['yashar', 'likud', 'rzp'], interests: 'ביטחון גבולות.', publicImplications: 'פשיעה בפריפריה.', outcomes: ['בלימה', 'החרפה'],
    options: [
      opt('firm', 'תגבור כוחות וגדר חכמה', 'עוצמה.', { security: 60, economy: -25 }, [fx('securityCondition', 2, 'בלימה'), fx('deficit', 0.3, 'עלות')], { resolve: 0.6, vol: 0.3 }),
      opt('negotiate', 'תיאום עם הירדנים', 'שיתוף.', { security: 10 }, [fx('securityCondition', 1, 'תיאום'), fx('intlRelations', 1, 'שיתוף')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'פיקוח טכנולוגי ורחפנים', 'טכנולוגיה.', { security: 25, economy: 10 }, [fx('securityCondition', 1.2, 'ניטור'), fx('investment', 0.6, 'טכנולוגיה')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'refugee-aid', category: 'foreign', title: 'בקשת סיוע הומניטרי לפליטים מאזור סכסוך', severity: 'moderate', persistent: false,
    background: 'ארגונים בינלאומיים מבקשים מישראל להשתתף בסיוע לפליטים.', development: 'הקבינט חלוק.',
    actors: ['democrats', 'yashar', 'otzma'], interests: 'ערכים מול משאבים.', publicImplications: 'תדמית בינלאומית.', outcomes: ['סיוע', 'סירוב'],
    options: [
      opt('firm', 'סירוב והפניה למדינות האזור', 'עמדה.', { security: 40 }, [fx('intlRelations', -1.5, 'ביקורת'), fx('socialCohesion', -0.3, 'מחלוקת')], { resolve: 0.6, vol: 0.3 }),
      opt('negotiate', 'סיוע כספי וציוד רפואי', 'סיוע מוגבל.', { security: 0 }, [fx('intlRelations', 1.5, 'עזרה'), fx('deficit', 0.1, 'עלות')], { resolve: 0.8, vol: 0.3 }),
      opt('alternative', 'שדה בית חולים צבאי', 'סיוע בשטח.', { security: -10 }, [fx('intlRelations', 2.5, 'הערכה'), fx('healthcare', -0.2, 'העמסה'), fx('deficit', 0.2, 'עלות')], { resolve: 0.7, vol: 0.3 }),
    ] },
  { id: 'oil-price-shock', category: 'economy', title: 'זינוק במחירי הדלק', severity: 'high', persistent: false,
    background: 'משבר בשווקי האנרגיה מעלה מחירי הדלק והתחבורה.', development: 'האוצר שוקל הפחתת מס.',
    actors: ['beyachad', 'likud', 'democrats'], interests: 'צרכנים מול הכנסות.', publicImplications: 'יוקר המחיה.', outcomes: ['הקלה', 'החרפה'],
    weight: s => 0.3 + Math.max(0, 60 - s.indicators.economyCondition) / 50,
    options: [
      opt('firm', 'הפחתת בלו על דלק', 'הקלה.', { economy: -25 }, [fx('costOfLiving', -0.8, 'מחירים'), fx('taxRevenue', -0.4, 'הכנסות'), fx('deficit', 0.4, 'עלות')], { resolve: 0.7, vol: 0.3 }),
      opt('negotiate', 'הסכם מחירים עם החברות', 'פשרה.', { economy: 0 }, [fx('costOfLiving', -0.4, 'פיקוח')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'עידוד תחבורה ציבורית וחשמלית', 'מעבר.', { economy: 10 }, [fx('infrastructure', 1, 'תחבורה'), fx('investment', 0.7, 'חשמל')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'construction-labor', category: 'economy', title: 'מחסור בעובדי בנייה', severity: 'moderate', persistent: false,
    background: 'מחסור בפועלים מעכב פרויקטי דיור.', development: 'קבלנים דורשים ויזות.',
    actors: ['beyachad', 'likud', 'otzma'], interests: 'דיור מול מדיניות הגירה.', publicImplications: 'מחירי דירות.', outcomes: ['הסדרה', 'עיכוב'],
    options: [
      opt('firm', 'הגדלת מכסות עובדים זרים', 'פתרון מהיר.', { economy: 40 }, [fx('housingIndex', -0.8, 'היצע'), fx('socialCohesion', -0.4, 'מחלוקת')], { resolve: 0.65, vol: 0.3 }),
      opt('negotiate', 'שילוב עובדים ישראלים בהכשרה מואצת', 'פשרה.', { economy: 10 }, [fx('housingIndex', -0.4, 'היצע'), fx('unemployment', -0.1, 'תעסוקה')], { resolve: 0.6, vol: 0.3 }),
      opt('alternative', 'תיעוש והתקנת מבנים טרומיים', 'טכנולוגיה.', { economy: 20 }, [fx('housingIndex', -0.6, 'בנייה מהירה'), fx('investment', 0.8, 'תעשיית בנייה')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'social-media-law', category: 'law', title: 'חוק לרגולציית רשתות חברתיות', severity: 'moderate', persistent: false,
    background: 'גל תוכן מסית ברשת מעורר דרישה להסדרה.', development: 'חברות הטכנולוגיה מתנגדות.',
    actors: ['yashar', 'democrats', 'otzma', 'likud'], interests: 'חופש מול אחריות.', publicImplications: 'שיח ציבורי.', outcomes: ['חקיקה', 'בלימה'],
    options: [
      opt('firm', 'חובת הסרת תוכן ושקיפות', 'אכיפה.', { security: 30, judiciary: 25 }, [fx('socialCohesion', 0.5, 'הפחתת הסתה'), fx('publicTrust', -0.5, 'חשש מצנזורה')], { resolve: 0.55, vol: 0.5 }),
      opt('negotiate', 'הסכם וולונטרי עם הפלטפורמות', 'שיתוף.', { judiciary: -5 }, [fx('socialCohesion', 0.4, 'מעקב'), fx('publicTrust', 0.3, 'איזון')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'חינוך דיגיטלי והעלאת מודעות', 'מניעה.', { economy: -10 }, [fx('socialCohesion', 0.6, 'חוסן'), fx('deficit', 0.1, 'עלות')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'judge-retirement', category: 'law', title: 'פרישת שופט עליון והמינוי הבא', severity: 'moderate', persistent: false,
    background: 'שופט בכיר פורש ומינוי מחליף נתון במחלוקת.', development: 'הוועדה חלוקה.',
    actors: ['likud', 'rzp', 'democrats', 'yashar'], interests: 'הרכב הערכאות.', publicImplications: 'אמון במערכת.', outcomes: ['מינוי', 'קיפאון'],
    options: [
      opt('firm', 'מינוי מועמד ממחנה הקואליציה', 'הכרעה.', { judiciary: 65 }, [fx('publicTrust', -1.5, 'חשש מפוליטיזציה'), fx('socialCohesion', -1, 'קיטוב')], { resolve: 0.55, vol: 0.6 }),
      opt('negotiate', 'מועמד מוסכם בין המחנות', 'פשרה.', { judiciary: 0 }, [fx('publicTrust', 1, 'הסכמה')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'הקפאת המינוי עד לשינוי הליך', 'עיכוב.', { judiciary: -15 }, [fx('publicTrust', 0.3, 'ריסון')], { resolve: 0.5, vol: 0.3 }),
    ] },
  { id: 'religious-court-powers', category: 'religion', title: 'מחלוקת על סמכויות בתי הדין הרבניים', severity: 'moderate', persistent: false,
    background: 'הצעה להרחיב סמכויות בתי הדין בענייני ממון וירושה.', development: 'ארגוני נשים מתנגדים.',
    actors: ['shas', 'utj', 'democrats', 'beiteinu'], interests: 'דת ומדינה.', publicImplications: 'שוויון בפני החוק.', outcomes: ['חקיקה', 'בלימה'],
    options: [
      opt('firm', 'הרחבת הסמכויות', 'חקיקה.', { religion: 70 }, [fx('socialCohesion', -1.5, 'מחאה'), fx('publicTrust', -0.5, 'ביקורת')], { resolve: 0.5, vol: 0.6 }),
      opt('negotiate', 'מנגנון בוררות וולונטרי', 'פשרה.', { religion: 10 }, [fx('socialCohesion', 0.3, 'איזון')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'שמירת הסטטוס קוו', 'בלימה.', { religion: -10 }, [fx('socialCohesion', 0.5, 'יציבות')], { resolve: 0.65, vol: 0.3 }),
    ] },
  { id: 'ultra-orthodox-draft-protest', category: 'religion', title: 'הפגנת ענק נגד גיוס חרדים', severity: 'high', persistent: false,
    background: 'מחאה המונית נגד אכיפת גיוס מביאה לחסימת כבישים.', development: 'המשטרה והממשלה נדרשות להחלטה.',
    actors: ['utj', 'shas', 'beiteinu', 'yashar'], interests: 'דת מול שוויון בנטל.', publicImplications: 'קיטוב.', outcomes: ['הרגעה', 'החרפה'],
    options: [
      opt('firm', 'אכיפה והרחקת מפגינים', 'כוח.', { security: 40, religion: -30 }, [fx('socialCohesion', -2, 'עימות'), fx('securityCondition', 0.3, 'סדר')], { resolve: 0.5, vol: 0.7 }),
      opt('negotiate', 'מתווה גיוס הדרגתי בהסכמה', 'פשרה.', { religion: 5 }, [fx('socialCohesion', 1, 'הרגעה'), fx('securityCondition', 0.3, 'כוח אדם')], { resolve: 0.6, vol: 0.5 }),
      opt('alternative', 'שירות לאומי אזרחי חלופי', 'חלופה.', { religion: 20 }, [fx('socialCohesion', 0.6, 'שילוב')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'suburban-gas-scare', category: 'society', title: 'אירוע חומרים מסוכנים באזור תעשייה', severity: 'high', persistent: false,
    background: 'דליפת חומרים מסוכנים בחיפה מחייבת פינוי חלקי.', development: 'משרד הגנת הסביבה מגיב.',
    actors: ['yashar', 'democrats', 'likud'], interests: 'בטיחות מול תעשייה.', publicImplications: 'חרדה ציבורית.', outcomes: ['השתלטות', 'נזק'],
    options: [
      opt('firm', 'סגירת המפעל ופינוי מיידי', 'אחריות.', { economy: -25 }, [fx('publicTrust', 1.5, 'נחישות'), fx('investment', -0.7, 'פגיעה בתעשייה')], { resolve: 0.75, vol: 0.3 }),
      opt('negotiate', 'הסכם עם התעשייה על הסדרת סיכונים', 'פשרה.', { economy: 10 }, [fx('publicTrust', 0.7, 'טיפול'), fx('infrastructure', 0.5, 'בטיחות')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'תוכנית להעתקת האזור התעשייתי', 'לטווח ארוך.', { economy: -20 }, [fx('infrastructure', 1.5, 'תכנון'), fx('deficit', 0.3, 'עלות')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'election-reform-vote', category: 'coalition', title: 'דרישה להצבעה חשאית על חוק מרכזי', severity: 'low', persistent: false,
    background: 'חברי קואליציה דורשים הצבעה חשאית כדי להימנע מלחץ פוליטי.', development: 'יו"ר הכנסת בוחן.',
    actors: ['yashar', 'likud', 'beyachad'], interests: 'משמעת מול מצפון.', publicImplications: 'עצמאות חברי כנסת.', outcomes: ['הסכמה', 'דחייה'],
    options: [
      opt('firm', 'שמירה על הצבעה גלויה', 'משמעת.', {  }, [fx('publicTrust', -0.2, 'חשש משמעת')], { resolve: 0.6, vol: 0.3 }),
      opt('negotiate', 'פשרה: הצבעה חשאית בנושאי מצפון בלבד', 'איזון.', {  }, [fx('publicTrust', 0.4, 'עצמאות')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'מעבר להצבעה חופשית באישור הסיעות', 'גמישות.', {  }, [fx('publicTrust', 0.4, 'חופש הצבעה')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'coalition-poll-slump', category: 'coalition', title: 'צניחה בסקרים מערערת את הקואליציה', severity: 'moderate', persistent: false,
    background: 'סקר מראה ירידה חדה בתמיכה בשותפות הקואליציה.', development: 'שותפים בוחנים אסטרטגיה.',
    actors: ['likud', 'shas', 'utj', 'otzma'], interests: 'הישרדות פוליטית.', publicImplications: 'תחושת שחיקה.', outcomes: ['התייצבות', 'התפוררות'],
    weight: s => 0.3 + Math.max(0, 55 - s.indicators.publicSupport) / 30,
    options: [
      opt('firm', 'דחייה ושמירה על המסלול', 'אי-שינוי.', {  }, [fx('publicTrust', -0.3, 'עיוורון')], { resolve: 0.5, vol: 0.5 }),
      opt('negotiate', 'חבילת הטבות לציבור ושיפור שירותים', 'איתות.', { economy: -20 }, [fx('publicTrust', 0.7, 'מענה'), fx('deficit', 0.3, 'עלות')], { resolve: 0.6, vol: 0.3 }),
      opt('alternative', 'החלפת דוברים ומסרים', 'תקשורת.', {  }, [fx('publicTrust', 0.2, 'מסר')], { resolve: 0.55, vol: 0.3 }),
    ] },
]
