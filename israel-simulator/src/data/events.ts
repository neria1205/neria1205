import type { DecisionOption, EffectKey, EventCategory, GameState, OptionKind, Severity, Stance } from '../types'

export interface EventTemplate {
  id: string
  category: EventCategory
  title: string
  background: string
  development: string
  severity: Severity
  /** party ids that care most (filtered to existing parties at runtime) */
  actors: string[]
  interests: string
  publicImplications: string
  persistent: boolean
  outcomes: string[]
  weight?: (s: GameState) => number
  /** Phase D-C: reasons shown to the player; and the parties the event is about, from live state */
  why?: (s: GameState) => string[]
  dynActors?: (s: GameState) => string[]
  options: Omit<DecisionOption, 'id'>[]
}

const fx = (key: EffectKey, delta: number, reason: string) => ({ key, delta, reason })
function opt(kind: OptionKind, title: string, description: string, stance: Stance, effects: ReturnType<typeof fx>[],
  o: { resolve?: number; vol?: number; fulfills?: string; partyFx?: DecisionOption['partyFx'] } = {}): Omit<DecisionOption, 'id'> {
  return { kind, title, description, stance, effects, resolveChance: o.resolve ?? 0.6, volatility: o.vol ?? 0.3, fulfills: o.fulfills, partyFx: o.partyFx }
}
const low = (s: GameState, k: keyof GameState['indicators']) => Math.max(0, 60 - s.indicators[k]) / 20

export const EVENT_TEMPLATES: EventTemplate[] = [
  // ───────── SECURITY ─────────
  { id: 'border-escalation', category: 'security', title: 'הסלמה בגבול הצפון', severity: 'high', persistent: true,
    background: 'בשבועות האחרונים נרשמו ירי ופרובוקציות לאורך הגבול הצפוני. תושבי היישובים הסמוכים מדווחים על ירידה בתחושת הביטחון.',
    development: 'מערכת הביטחון מציגה לקבינט מתווה פעולה והשר הממונה תובע החלטה ברורה לפני שהמצב יתפרץ.',
    actors: ['otzma', 'rzp', 'yashar', 'likud'], interests: 'מפלגות הימין דורשות תגובה תקיפה; האופוזיציה הממלכתית מזהירה מהסלמה בלתי מבוקרת.',
    publicImplications: 'תושבי הצפון מצפים להחלטה; לשיקולי הרתעה יש מחיר כלכלי ודיפלומטי.',
    outcomes: ['הרגעה מדינית', 'הסלמה מוגבלת', 'מבצע רחב'],
    weight: s => 1.2 + low(s, 'securityCondition'),
    options: [
      opt('firm', 'מבצע צבאי ממוקד', 'אישור מבצע ממוקד להרחקת האיום מהגבול ופגיעה בתשתיות עוינות.', { security: 85, judiciary: 10 },
        [fx('securityCondition', 6, 'הרתעה והרחקת האיום מהגבול'), fx('intlRelations', -4, 'ביקורת בינלאומית על ההסלמה'), fx('defenseSpend', 0.3, 'עלות מבצעית והפעלת מילואים'), fx('investment', -2, 'חשש משקיעים מהסלמה')], { resolve: 0.45, vol: 0.55 }),
      opt('negotiate', 'מתווה מדיני בתיווך אמריקאי', 'משא ומתן עקיף להסדר ביטחוני תוך שימור היכולת הצבאית.', { security: -25 },
        [fx('securityCondition', 2, 'הרגעה חלקית בעקבות הסדר'), fx('intlRelations', 4, 'שיתוף פעולה עם וושינגטון'), fx('publicTrust', -1, 'ביקורת על "הססנות"')], { resolve: 0.55, vol: 0.35 }),
      opt('alternative', 'חיזוק הגנה אזרחית והרתעה שקטה', 'השקעה בהגנה אזרחית, פיתוח מרחב מוגן ופעולה מודיעינית שקטה.', { security: 30, economy: -10 },
        [fx('securityCondition', 3, 'הגנה משופרת לתושבים'), fx('infrastructure', 2, 'השקעה במרחבים מוגנים'), fx('deficit', 0.2, 'עלות תקציבית נוספת')], { resolve: 0.4, vol: 0.25 }),
    ] },
  { id: 'reserve-crisis', category: 'security', title: 'משבר המילואים', severity: 'moderate', persistent: true,
    background: 'אחוזי ההתייצבות למילואים יורדים. משרתים מדווחים על שחיקה כלכלית ומשפחתית.',
    development: 'הצבא מזהיר מפני פגיעה בכשירות ומבקש הרחבת מאגר המשרתים והעלאת התגמולים.',
    actors: ['beiteinu', 'yashar', 'utj', 'shas'], interests: 'הציבור החילוני-ממלכתי דורש חלוקת נטל; המפלגות החרדיות מתנגדות לפגיעה בפטורים.',
    publicImplications: 'סוגיית הנטל מעמיקה קרעים חברתיים.', outcomes: ['פיצוי משרתים', 'חוק גיוס מוסכם', 'המשך שחיקה'],
    weight: s => 1 + low(s, 'socialCohesion'),
    options: [
      opt('firm', 'גיוס רחב וסנקציות על משתמטים', 'קידום חוק שמרחיב את הגיוס וקובע סנקציות אישיות.', { religion: -75, security: 40 },
        [fx('securityCondition', 3, 'הגדלת כוח האדם'), fx('socialCohesion', -2, 'מתחים סביב ציבור חרדי'), fx('publicTrust', 1, 'שוויון בנטל נתפס כהוגן')], { resolve: 0.5, vol: 0.55, fulfills: 'conscription' }),
      opt('negotiate', 'חוק גיוס הדרגתי בהסכמה', 'הסכמה הדרגתית עם הנהגת הציבור החרדי ויעדי גיוס מדורגים.', { religion: 10, security: 15 },
        [fx('securityCondition', 1, 'תוספת מוגבלת של כוח אדם'), fx('socialCohesion', 1, 'הפחתת מתחים'), fx('publicTrust', -1, 'חשש מ"הסדר קוסמטי"')], { resolve: 0.55, vol: 0.3 }),
      opt('alternative', 'חבילת תגמולים נרחבת למשרתי מילואים', 'הטבות מס, דיור וגמול כדי להגדיל את ההתנדבות.', { economy: -30, security: 20 },
        [fx('securityCondition', 2, 'שיפור נכונות להתייצב'), fx('deficit', 0.3, 'עלות החבילה'), fx('socialCohesion', 1, 'הכרה במשרתים')], { resolve: 0.5, vol: 0.2 }),
    ] },
  { id: 'intel-controversy', category: 'security', title: 'מחלוקת מודיעינית', severity: 'moderate', persistent: false,
    background: 'דליפה לתקשורת חושפת חילוקי דעות חריפים בין גורמי מודיעין לדרג המדיני.',
    development: 'ועדות הכנסת תובעות הבהרות והאופוזיציה מציעה ועדת בדיקה.', actors: ['yashar', 'democrats', 'likud'],
    interests: 'הקואליציה חוששת מאחריות אישית; האופוזיציה רואה הזדמנות.', publicImplications: 'אמון הציבור במערכת הביטחון ובדרג המדיני על הפרק.',
    outcomes: ['בדיקה פנימית', 'ועדת חקירה', 'הסלמה פוליטית'],
    options: [
      opt('firm', 'הקמת ועדת בדיקה ממשלתית', 'ועדה בסמכות ממשלתית עם דוח תוך שלושה חודשים.', { judiciary: 10, security: 10 },
        [fx('publicTrust', 2, 'שקיפות ונכונות לבדיקה'), fx('securityCondition', 0, 'אין השפעה מיידית על המצב המבצעי')], { resolve: 0.7 }),
      opt('negotiate', 'דיון סגור בוועדת החוץ והביטחון', 'שיתוף האופוזיציה בתדריך סגור והסכמה על מנגנון בקרה.', { judiciary: -10 },
        [fx('publicTrust', 1, 'שיתוף האופוזיציה'), fx('socialCohesion', 1, 'ירידת הטונים')], { resolve: 0.6 }),
      opt('alternative', 'החלפת בכירים ורענון מערך המודיעין', 'מינוי מפקדים חדשים והבלטת רפורמה פנימית.', { security: 20, judiciary: 30 },
        [fx('securityCondition', 1, 'רענון הנהגה'), fx('publicTrust', -1, 'תחושת העברת אשמה')], { resolve: 0.5, vol: 0.4 }),
    ] },
  { id: 'defense-procurement', category: 'security', title: 'מחלוקת רכש ביטחוני', severity: 'moderate', persistent: false,
    background: 'צה"ל מבקש להאיץ רכש מערכות הגנה, אך האוצר מתנגד לחריגה מהמסגרת.', development: 'שר הביטחון ושר האוצר מגיעים להכרעת ראש הממשלה.',
    actors: ['likud', 'rzp', 'otzma'], interests: 'חילוקי עדיפויות בין ביטחון לבין מסגרת התקציב.', publicImplications: 'הציבור רגיש לעלות ולביטחון גם יחד.',
    outcomes: ['הגדלת תקציב', 'פשרה', 'דחייה'],
    options: [
      opt('firm', 'אישור מלא של הרכש', 'הגדלת תקציב הביטחון לטובת רכש מואץ.', { security: 70, economy: -20 },
        [fx('securityCondition', 4, 'הגדלת יכולת ההגנה'), fx('defenseSpend', 0.4, 'תוספת תקציב ביטחון'), fx('deficit', 0.4, 'אין מקור מימון מקביל'), fx('expenditure', 0.4, 'הוצאה ממשלתית עולה')], { resolve: 0.8 }),
      opt('negotiate', 'שלבי רכש מדורגים', 'פריסה על פני שנתיים והעברת חלק מהמימון מסעיפים אחרים.', { security: 25, economy: 20 },
        [fx('securityCondition', 2, 'שיפור הדרגתי'), fx('defenseSpend', 0.2, 'תוספת מתונה')], { resolve: 0.75 }),
      opt('alternative', 'קידום יצרנות מקומית ושותפויות', 'הסכמי ייצור משותף עם בעלות ברית והשקעה בתעשייה.', { security: 30, economy: 30 },
        [fx('securityCondition', 2, 'פיתוח יכולות עצמאיות'), fx('investment', 3, 'השקעה בתעשייה'), fx('intlRelations', 2, 'שיתוף פעולה בטחוני')], { resolve: 0.6, vol: 0.3 }),
    ] },
  // ───────── FOREIGN ─────────
  { id: 'us-friction', category: 'foreign', title: 'מתיחות עם וושינגטון', severity: 'high', persistent: true,
    background: 'ממשל ארה"ב מביע אי-נחת ציבורית ממדיניות ישראל ומאיים לעכב משלוחי נשק ושיתוף פעולה.',
    development: 'שגריר ישראל מדווח על שיחות קשות ועל דרישה למהלך מדיני ברור.', actors: ['likud', 'yashar', 'beyachad', 'otzma'],
    interests: 'הקואליציה חלוקה בין שימור הברית לעצמאות מדינית.', publicImplications: 'הברית עם ארה"ב קריטית לביטחון ולכלכלה.',
    outcomes: ['הסדר מחודש', 'פגיעה ביחסים', 'שיתוף פעולה מורחב'],
    weight: s => 1 + low(s, 'intlRelations'),
    options: [
      opt('firm', 'עמידה בעמדה ללא פשרות', 'הצהרה פומבית על עצמאות מדינית ודחיית הדרישות.', { security: 60, judiciary: 10 },
        [fx('intlRelations', -6, 'עימות פומבי עם בעלת הברית'), fx('securityCondition', -1, 'סיכון לאספקה בטחונית'), fx('investment', -2, 'אי ודאות')], { resolve: 0.3, vol: 0.6 }),
      opt('negotiate', 'מסע דיפלומטי לוושינגטון', 'פגישת מנהיגים, מתווה הבנות ושיתוף פעולה אזורי.', { security: -10 },
        [fx('intlRelations', 5, 'הידוק קשרים והבנות'), fx('publicTrust', 1, 'נתפס כמנהיגות אחראית')], { resolve: 0.65, vol: 0.35 }),
      opt('alternative', 'גיוס תמיכת הקונגרס והקהילה היהודית', 'עקיפה של הממשל באמצעות לחץ ציבורי ופוליטי.', { security: 40 },
        [fx('intlRelations', -1, 'מתח עם הממשל'), fx('securityCondition', 1, 'תמיכה בקונגרס'), fx('publicTrust', -1, 'שחיקה פוליטית')], { resolve: 0.4, vol: 0.5 }),
    ] },
  { id: 'normalization', category: 'foreign', title: 'הזדמנות לנורמליזציה אזורית', severity: 'moderate', persistent: false,
    background: 'מדינה ערבית מסמנת נכונות לדון בהסכם נורמליזציה בתנאי התקדמות מדינית.', development: 'המתווה כולל דרישות בנוגע לזירה הפלסטינית.',
    actors: ['rzp', 'otzma', 'yashar', 'democrats'], interests: 'הימין הקיצוני מתנגד לכל ויתור; המרכז-שמאל תומך.', publicImplications: 'הסכם עשוי לשפר כלכלה וביטחון אך מעורר התנגדות פוליטית.',
    outcomes: ['הסכם', 'עיכוב', 'כישלון'],
    options: [
      opt('firm', 'קידום ההסכם מול התנגדות הקואליציה', 'חתימה על מתווה מול מחאת הימין.', { security: -50 },
        [fx('intlRelations', 7, 'פריצת דרך דיפלומטית'), fx('investment', 4, 'פתיחת שווקים'), fx('securityCondition', 2, 'ייצוב אזורי')], { resolve: 0.7, vol: 0.5 }),
      opt('negotiate', 'מו"מ מדורג עם התחייבויות הדדיות', 'צעדי אמון הדדיים בהדרגה.', { security: -15 },
        [fx('intlRelations', 3, 'מומנטום חיובי'), fx('investment', 1, 'ציפייה להסכם')], { resolve: 0.5 }),
      opt('alternative', 'הצעה למסלול כלכלי בלבד', 'שיתוף פעולה כלכלי-טכנולוגי ללא הסכם פורמלי.', { economy: 40, security: 10 },
        [fx('investment', 3, 'מיזמים משותפים'), fx('intlRelations', 2, 'בניית אמון')], { resolve: 0.55 }),
    ] },
  { id: 'eu-pressure', category: 'foreign', title: 'לחץ אירופי וסנקציות אפשריות', severity: 'moderate', persistent: false,
    background: 'האיחוד האירופי דן בצעדים כלכליים ובהגבלת שיתוף פעולה.', development: 'מדינות חברות מבקשות שיחות עם ירושלים.',
    actors: ['democrats', 'beyachad', 'rzp'], interests: 'הימין רואה בכך התערבות; המרכז חושש מפגיעה בסחר.', publicImplications: 'ייצוא וחברות הייטק רגישים לשינויים.',
    outcomes: ['הרגעה', 'סנקציות חלקיות'],
    options: [
      opt('firm', 'דחיית הדרישות וקמפיין הסברה', 'הצגת עמדה נחרצת וביקורת על אירופה.', { security: 55 },
        [fx('intlRelations', -4, 'הרעה ביחסים'), fx('investment', -2, 'חשש מהסלמת סנקציות')], { resolve: 0.4, vol: 0.5 }),
      opt('negotiate', 'שיחות דיפלומטיות ושינויי מדיניות מוגבלים', 'פשרות נקודתיות תמורת הקפאת הצעדים.', { security: -20 },
        [fx('intlRelations', 4, 'פתרון דיפלומטי'), fx('investment', 1, 'ירידת אי הוודאות')], { resolve: 0.7 }),
      opt('alternative', 'הפיכת הסחר לברית בינלאומית אחרת', 'חיזוק קשרים עם אסיה ומדינות מתפתחות.', { economy: 30 },
        [fx('investment', 2, 'גיוון שווקים'), fx('intlRelations', 1, 'קשרים חדשים')], { resolve: 0.5 }),
    ] },
  // ───────── ECONOMY ─────────
  { id: 'cost-of-living', category: 'economy', title: 'משבר יוקר המחיה', severity: 'high', persistent: true,
    background: 'מחירי המזון והדיור מזנקים; קמפיינים ציבוריים וחתימות מדווחים על כעס רחב.', development: 'שרים מציעים חבילות הצלה סותרות.',
    actors: ['shas', 'utj', 'beiteinu', 'democrats'], interests: 'המפלגות החברתיות דורשות סיוע ישיר; האוצר מזהיר מהגדלת הגירעון.',
    publicImplications: 'משקי בית רבים מתקשים לסיים את החודש.', outcomes: ['הקלה בהוצאות', 'הידרדרות', 'רפורמה מבנית'],
    weight: s => 1 + Math.max(0, s.economy.inflation - 3) * 0.7 + Math.max(0, (s.economy.costOfLiving - 100) / 30),
    options: [
      opt('firm', 'פיקוח מחירים וביטול מכסים', 'צעדים מיידיים לבלימת מחירי סל בסיסי.', { economy: -50 },
        [fx('costOfLiving', -2.5, 'הפחתת מחירי מוצרים נבחרים'), fx('inflation', -0.3, 'ריסון זמני'), fx('investment', -2, 'הרתעת יבואנים'), fx('deficit', 0.2, 'אובדן הכנסות ממכסים')], { resolve: 0.45, vol: 0.4 }),
      opt('negotiate', 'הסכם מחירים עם הרשתות והיבואנים', 'הסכמות וולונטריות וחבילת הטבות לאוכלוסיות חלשות.', { economy: -15 },
        [fx('costOfLiving', -1.5, 'הפחתות מוסכמות'), fx('socialCohesion', 1, 'תחושת שיתוף'), fx('deficit', 0.1, 'עלות סבסוד קטנה')], { resolve: 0.55 }),
      opt('alternative', 'תחרות ורפורמה ביבוא', 'פתיחת שוק, הקלות רגולטוריות והגברת התחרות.', { economy: 70 },
        [fx('costOfLiving', -3, 'ירידת מחירים בטווח הבינוני'), fx('investment', 3, 'שוק פתוח יותר'), fx('socialCohesion', -1, 'חששות של יצרנים מקומיים')], { resolve: 0.5, vol: 0.45 }),
    ] },
  { id: 'budget-negotiation', category: 'economy', title: 'משא ומתן על תקציב המדינה', severity: 'high', persistent: true,
    background: 'הקואליציה צריכה לאשר את התקציב עד למועד הסטטוטורי; חברי קואליציה מגישים דרישות שוות מיליארדים.', development: 'כישלון באישור התקציב מוביל לבחירות אוטומטיות.',
    actors: ['shas', 'utj', 'rzp', 'otzma'], interests: 'כל מפלגה תובעת תקציבי מגזר ואכיפת הסכמים קואליציוניים.', publicImplications: 'תקציב מדיני משפיע על כל משק בית.',
    outcomes: ['תקציב מאושר', 'מתיחות', 'פירוק הכנסת'],
    weight: s => (s.economy.budgetApproved ? 0.4 : 3),
    options: [
      opt('firm', 'תקציב צנוע וקיצוץ רוחבי', 'קיצוץ של מאות מיליונים לשם יציבות פיסקלית.', { economy: 60, religion: -10 },
        [fx('deficit', -0.6, 'קיצוץ הוצאות'), fx('expenditure', -0.5, 'צמצום הוצאה'), fx('education', -1, 'פגיעה בשירותים'), fx('healthcare', -1, 'פגיעה בשירותים')], { resolve: 0.7, vol: 0.5, fulfills: 'budget' }),
      opt('negotiate', 'חבילת פשרות עם כלל השותפים', 'שיתוף כל השותפים בהקצאות כנגד תמיכה מלאה בתקציב.', { economy: -10, religion: 25 },
        [fx('deficit', 0.4, 'הקצאות סקטוריאליות'), fx('expenditure', 0.4, 'הוצאה גבוהה'), fx('socialCohesion', -1, 'ביקורת על "תקציבי כיסוי"')], { resolve: 0.8, fulfills: 'budget' }),
      opt('alternative', 'תקציב פיתוח וצמיחה', 'השקעה בתשתיות והייטק המומנת מהכנסות עתידיות.', { economy: 20 },
        [fx('infrastructure', 3, 'השקעה בתשתיות'), fx('investment', 2, 'שיפור אקלים עסקי'), fx('deficit', 0.5, 'מימון באמצעות גירעון')], { resolve: 0.65, vol: 0.4, fulfills: 'budget' }),
    ] },
  { id: 'housing-crisis', category: 'economy', title: 'משבר הדיור', severity: 'moderate', persistent: true,
    background: 'מחירי הדיור שוברים שיאים וצעירים מוותרים על רכישת דירה.', development: 'הממשלה נדרשת להכריע בין היצע, סבסוד וביקוש.',
    actors: ['beyachad', 'yashar', 'shas'], interests: 'מגזרים שונים מבקשים מענים שונים.', publicImplications: 'דור שלם מוצא עצמו מחוץ לשוק.',
    outcomes: ['הסדר מדורג', 'המשך עליות'],
    weight: s => 1 + Math.max(0, (s.economy.housingIndex - 110) / 20),
    options: [
      opt('firm', 'שיווק קרקעות בהיקף חסר תקדים', 'האצת תכנון ומכרזים, קיצור הליכים.', { economy: 40 },
        [fx('housingIndex', -3, 'הגדלת היצע'), fx('infrastructure', 1, 'פיתוח שכונות'), fx('socialCohesion', -1, 'התנגדות מקומית')], { resolve: 0.45, vol: 0.4 }),
      opt('negotiate', 'הסכם גג עם רשויות ויזמים', 'הקצאות הדדיות, שכר דירה מוגן וקצבי בנייה.', { economy: 0 },
        [fx('housingIndex', -2, 'סיוע ויצירת היצע'), fx('socialCohesion', 1, 'שיתוף')], { resolve: 0.55 }),
      opt('alternative', 'מיסוי דירות ריקות ומשקיעים', 'מס גבוה על דירות נוספות לצורך הורדת ביקוש.', { economy: -40 },
        [fx('housingIndex', -2.5, 'ירידת ביקוש'), fx('investment', -1, 'פגיעה בשוק הנדל"ן'), fx('taxRevenue', 0.2, 'הכנסות ממס')], { resolve: 0.5, vol: 0.4 }),
    ] },
  { id: 'labor-strike', category: 'economy', title: 'שביתה כללית', severity: 'high', persistent: false,
    background: 'ההסתדרות מאיימת בשביתה כללית בגין פגיעה בשכר ובתנאי העסקה.', development: 'המשק עומד על סף שיתוק.',
    actors: ['democrats', 'shas', 'yashar'], interests: 'נציגי עובדים מול האוצר.', publicImplications: 'השבתת שירותים תפגע ישירות בציבור.',
    outcomes: ['הסכם שכר', 'שביתה מתמשכת'],
    options: [
      opt('firm', 'צו מניעה ועימות מול ההסתדרות', 'פנייה לבית הדין לעבודה לעצירת השביתה.', { economy: 50, judiciary: 10 },
        [fx('gdpGrowth', 0.1, 'הימנעות משיתוק'), fx('socialCohesion', -2, 'מתיחות עם העובדים'), fx('publicTrust', -1, 'נתפס כהתנכלות')], { resolve: 0.55, vol: 0.5 }),
      opt('negotiate', 'הסכם שכר ושיפור תנאים', 'פשרה על שכר ותנאים עם התחייבות לתקופה.', { economy: -35 },
        [fx('expenditure', 0.2, 'עלות שכר גבוהה'), fx('socialCohesion', 2, 'שקט תעשייתי'), fx('unemployment', 0, 'ללא השפעה')], { resolve: 0.85 }),
      opt('alternative', 'מנגנון בוררות מחייב', 'בורר מוסכם יכריע בסכסוך.', { economy: 0, judiciary: -10 },
        [fx('socialCohesion', 1, 'הליך מוסכם'), fx('publicTrust', 1, 'פתרון הליכתי')], { resolve: 0.7 }),
    ] },
  // ───────── RELIGION ─────────
  { id: 'conscription-law', category: 'religion', title: 'חוק הגיוס והפטור החרדי', severity: 'critical', persistent: true,
    background: 'בג"ץ וההגמוניה הצבאית דורשים הסדר גיוס; מפלגות חרדיות מזהירות מפני נפילת הממשלה.', development: 'הצעת חוק חדשה תכריע את גורל הקואליציה.',
    actors: ['utj', 'shas', 'beiteinu', 'yashar', 'rzp'], interests: 'המפלגות החרדיות רואות בפטור קו אדום; ישראל ביתנו מאיימת בפרישה אם לא יהיה שוויון בנטל.',
    publicImplications: 'סוגיה מכרעת בציבור שכבר חצוי.', outcomes: ['חוק מוסכם', 'משבר קואליציוני', 'פסיקת בג"ץ'],
    weight: s => (s.government.agreements.some(a => a.tag === 'conscription' && a.fulfilled === null) ? 2.2 : 1.1),
    options: [
      opt('firm', 'הטלת גיוס חובה לכלל האוכלוסייה', 'חוק שוויוני עם יעדים מחייבים וסנקציות.', { religion: -85, security: 40 },
        [fx('securityCondition', 3, 'כוח אדם נוסף'), fx('socialCohesion', -3, 'ניכור חרדי'), fx('publicTrust', 2, 'שוויון בנטל')], { resolve: 0.45, vol: 0.7, fulfills: 'conscription' }),
      opt('negotiate', 'הסדר מדורג עם הפטרים מעטים', 'יעדים הדרגתיים, מסלולים אזרחיים ושמירה על עולם התורה.', { religion: 30 },
        [fx('socialCohesion', 0, 'פשרה מאזנת'), fx('publicTrust', -1, 'ביקורת על "הסדר מדומה"'), fx('securityCondition', 1, 'תוספת מצומצמת')], { resolve: 0.6, vol: 0.4, fulfills: 'conscription' }),
      opt('alternative', 'חוק ישיבות ושירות לאומי אזרחי', 'הקמת מסלולי שירות אזרחי כחלופה מלאה לצבא.', { religion: 55, security: -10 },
        [fx('socialCohesion', -1, 'ביקורת חילונית'), fx('securityCondition', -1, 'פגיעה בסיוע לצבא'), fx('publicTrust', -1, 'נתפס כהתקפלות')], { resolve: 0.55, vol: 0.45, fulfills: 'conscription' }),
    ] },
  { id: 'shabbat-transport', category: 'religion', title: 'תחבורה ציבורית בשבת', severity: 'moderate', persistent: false,
    background: 'עיריות ותושבים מבקשים הפעלת תחבורה ציבורית בשבת במרכז הארץ.', development: 'שרי הדת מתנגדים; משרד התחבורה מציע מתווה אזורי.',
    actors: ['shas', 'utj', 'beiteinu', 'democrats'], interests: 'מתח בין הסטטוס קוו לבין חופש התנועה.', publicImplications: 'מנפץ את הפער החילוני-דתי.',
    outcomes: ['מתווה אזורי', 'שימור הסטטוס קוו'],
    options: [
      opt('firm', 'שימור הסטטוס קוו בהחלטה נחרצת', 'דחיית היוזמות והבטחת הסדרי שבת קיימים.', { religion: 70 },
        [fx('socialCohesion', -1, 'תסכול חילוני'), fx('publicTrust', -1, 'נתפס כהכתבה דתית')], { resolve: 0.7, fulfills: 'status_quo' }),
      opt('negotiate', 'ניסוי מוגבל באזור מרכז', 'פיילוט מוגבל עם התחשבות במסורת.', { religion: -10 },
        [fx('socialCohesion', 1, 'ביטוי מאוזן'), fx('infrastructure', 1, 'שיפור שירותים')], { resolve: 0.6 }),
      opt('alternative', 'שירות מוניות שיתופי בשבת', 'חלופה פרטית שאינה בסמכות ציבורית.', { religion: 15, economy: 30 },
        [fx('socialCohesion', 0, 'פשרה תפעולית'), fx('investment', 1, 'יזמות')], { resolve: 0.55 }),
    ] },
  { id: 'civil-marriage', category: 'religion', title: 'נישואין אזרחיים וקונברסיה', severity: 'moderate', persistent: false,
    background: 'הצעות חוק לאישור נישואין אזרחיים והסדרת הגיור מועמדות להצבעה.', development: 'שותפות חרדיות מתנגדות; ישראל ביתנו מאיימת לקדם בכוחות עצמה.',
    actors: ['beiteinu', 'shas', 'utj', 'yashar'], interests: 'שאלת הזהות והדת במדינה.', publicImplications: 'מיליוני אזרחים ללא אפשרות נישואין אזרחיים.',
    outcomes: ['חוק', 'דחייה', 'פשרה'],
    options: [
      opt('firm', 'קידום חוק נישואין אזרחיים', 'העברת חוק מלא ללא הסכמת השותפות הדתיות.', { religion: -80 },
        [fx('socialCohesion', 2, 'הכרה בקבוצות מודרות'), fx('publicTrust', 2, 'מענה לצורך ציבורי')], { resolve: 0.6, vol: 0.65 }),
      opt('negotiate', 'מסלול נישואין חלופי מוסכם', 'הסכמה על רישום בקהילה ללא פגיעה ברבנות.', { religion: 0 },
        [fx('socialCohesion', 1, 'פשרה מרגיעה')], { resolve: 0.55 }),
      opt('alternative', 'דחיית הדיון לוועדה', 'ועדה מייעצת ודוח עם המלצות.', { religion: 20 },
        [fx('publicTrust', -1, 'נתפס כדחיינות')], { resolve: 0.3, vol: 0.2 }),
    ] },
  // ───────── SOCIETY ─────────
  { id: 'health-crisis', category: 'society', title: 'משבר במערכת הבריאות', severity: 'high', persistent: true,
    background: 'עומס במחלקות, מחסור ברופאים ובאחיות ופיצוץ בתורים לרופאים.', development: 'ארגוני רופאים מאיימים בפעולות שיבוש.',
    actors: ['democrats', 'shas', 'yashar'], interests: 'כולם מסכימים על הבעיה - לא על מקור המימון.', publicImplications: 'פגיעה ישירה באיכות החיים.',
    outcomes: ['הסכם', 'שיבוש מתמשך'], weight: s => 1 + low(s, 'healthcare'),
    options: [
      opt('firm', 'תוכנית חירום ממשלתית', 'הקצאה מיידית לגיוס כוח אדם ותוספת מיטות.', { economy: -40 },
        [fx('healthcare', 5, 'תוספת כוח אדם ומיטות'), fx('deficit', 0.4, 'עלות התוכנית'), fx('expenditure', 0.4, 'הוצאות בריאות')], { resolve: 0.55 }),
      opt('negotiate', 'הסכם עם ארגוני הרופאים', 'שכר, תנאים והסכמה על קווים אדומים.', { economy: -15 },
        [fx('healthcare', 3, 'שיפור תנאים'), fx('socialCohesion', 1, 'שיתוף')], { resolve: 0.7 }),
      opt('alternative', 'ביטוח משלים ושילוב פרטי', 'הכנסת מנגנוני שוק לסיוע.', { economy: 55 },
        [fx('healthcare', 2, 'קיצור תורים'), fx('socialCohesion', -2, 'חשש להעמקת פערים'), fx('deficit', -0.1, 'הקלה בהוצאה')], { resolve: 0.5, vol: 0.45 }),
    ] },
  { id: 'teachers-strike', category: 'society', title: 'שביתת מורים', severity: 'moderate', persistent: false,
    background: 'ארגוני המורים שובתים בשל שכר, כיתות צפופות ושחיקה.', development: 'הורים מוחים; משרד החינוך מבקש סמכות להפעלת מנגנון חירום.',
    actors: ['democrats', 'yashar', 'beyachad'], interests: 'שכר, תוכנית לימודים ושליטה על החינוך.', publicImplications: 'מיליון תלמידים מחוץ לכיתות.',
    outcomes: ['הסכם', 'שביתה ממושכת'], weight: s => 1 + low(s, 'education'),
    options: [
      opt('firm', 'עימות ופנייה לבית הדין', 'דרישה להפסיק את השביתה.', { economy: 40 },
        [fx('education', -2, 'פגיעה בלמידה'), fx('socialCohesion', -2, 'כעס מורים והורים'), fx('publicTrust', -1, 'נתפס כאטימות')], { resolve: 0.5, vol: 0.55 }),
      opt('negotiate', 'הסכם שכר והפחתת צפיפות', 'תוספות שכר וייעוד תקנים.', { economy: -25 },
        [fx('education', 3, 'שיפור תנאים'), fx('expenditure', 0.2, 'הוצאה נוספת')], { resolve: 0.85 }),
      opt('alternative', 'רפורמה במבנה השכר והעדיפות', 'שכר תלוי איכות ותגמול למצוינות.', { economy: 30 },
        [fx('education', 2, 'תמריצי איכות'), fx('socialCohesion', -1, 'התנגדות ארגונים')], { resolve: 0.5, vol: 0.4 }),
    ] },
  { id: 'social-protest', category: 'society', title: 'גל מחאה חברתית', severity: 'high', persistent: true,
    background: 'עשרות אלפים מפגינים ברחבי הארץ נגד מדיניות הממשלה ומחירי המחיה.', development: 'המשטרה מדווחת על עימותים; ארגוני הפגנה דורשים פגישה.',
    actors: ['democrats', 'yashar', 'otzma'], interests: 'האופוזיציה תומכת במחאה; הימין דורש אכיפה.', publicImplications: 'מחאה ממושכת תחליש את הלגיטימציה.',
    outcomes: ['שיחה ופשרה', 'הסלמה'], weight: s => 1 + low(s, 'publicTrust') + low(s, 'socialCohesion'),
    options: [
      opt('firm', 'אכיפה נחרצת של הסדר הציבורי', 'פעולה משטרתית נגד הפרות סדר.', { security: 40, judiciary: 25 },
        [fx('socialCohesion', -3, 'עימותים ברחוב'), fx('publicTrust', -2, 'ביקורת על שימוש בכוח')], { resolve: 0.4, vol: 0.6 }),
      opt('negotiate', 'פגישה עם נציגי המחאה והבטחות', 'דיאלוג והתחייבות לצעדים מוגדרים.', { economy: -15 },
        [fx('socialCohesion', 2, 'הפחתת מתח'), fx('publicTrust', 2, 'הקשבה')], { resolve: 0.7 }),
      opt('alternative', 'ועדה ציבורית עם סמכות מייעצת', 'ועדה עם נציגי חברה אזרחית ולוחות זמנים.', { judiciary: -10 },
        [fx('publicTrust', 1, 'בחירה בהליך'), fx('socialCohesion', 1, 'מתן במה')], { resolve: 0.5 }),
    ] },
  // ───────── LAW ─────────
  { id: 'judicial-reform', category: 'law', title: 'רפורמה במערכת המשפט', severity: 'critical', persistent: true,
    background: 'מפלגות בקואליציה מקדמות הצעות שיפגעו בסמכויות בית המשפט העליון; ארגוני אזרחים מתנגדים.', development: 'ההצבעה בכנסת קרובה ופגישת היועצת המשפטית דורשת תשובה.',
    actors: ['likud', 'otzma', 'rzp', 'yashar', 'democrats'], interests: 'הקואליציה רואה עליונות הרשות המבצעת; האופוזיציה נלחמת.', publicImplications: 'סוגיה משקפת את המחלוקת החברתית-פוליטית.',
    outcomes: ['חקיקה', 'פשרה', 'מחאה'],
    weight: s => (s.government.agreements.some(a => a.tag === 'judiciary' && a.fulfilled === null) ? 2 : 1),
    options: [
      opt('firm', 'חקיקה מהירה של רפורמה רחבה', 'העברת החוקים בקריאות מואצות.', { judiciary: 90, security: 10 },
        [fx('publicTrust', -3, 'ביקורת על הליך מואץ'), fx('socialCohesion', -3, 'קיטוב'), fx('investment', -3, 'חשש מפגיעה בשלטון החוק'), fx('intlRelations', -2, 'ביקורת בינלאומית')], { resolve: 0.6, vol: 0.7, fulfills: 'judiciary' }),
      opt('negotiate', 'דיאלוג ופשרה עם האופוזיציה', 'מתווה מוסכם בתיווך נשיא המדינה.', { judiciary: 10 },
        [fx('publicTrust', 2, 'שיתוף'), fx('socialCohesion', 2, 'ירידה בטונים')], { resolve: 0.55, vol: 0.35, fulfills: 'judiciary' }),
      opt('alternative', 'רפורמה מצומצמת בהליכי המינוי', 'שינוי נקודתי בהרכב ועדות והליכי בחירה.', { judiciary: 45 },
        [fx('publicTrust', -1, 'חשדנות'), fx('socialCohesion', -1, 'מחאות מוגבלות')], { resolve: 0.65, vol: 0.4, fulfills: 'judiciary' }),
    ] },
  { id: 'corruption-allegation', category: 'law', title: 'חשדות שחיתות כלפי בכיר בממשלה', severity: 'high', persistent: false,
    background: 'חקירה פלילית נחשפת כלפי בכיר/ה בקואליציה.', development: 'האופוזיציה דורשת הדחה; השותפים מתלבטים.',
    actors: ['yashar', 'democrats', 'beiteinu', 'likud'], interests: 'שמירה על הממשלה לעומת תדמית ציבורית.', publicImplications: 'אמון הציבור על הפרק.',
    outcomes: ['הדחה', 'הגנה', 'מחלוקת'],
    options: [
      opt('firm', 'השעיית הבכיר עד סיום הבדיקה', 'הרחקה זמנית כדי להגן על האמון.', { judiciary: -40 },
        [fx('publicTrust', 3, 'נראות של שקיפות'), fx('socialCohesion', 1, 'הפגת כעס')], { resolve: 0.75 }),
      opt('negotiate', 'ועדת אתיקה פנימית', 'בדיקה ועדת אתיקה עם מועד סיום.', { judiciary: 10 },
        [fx('publicTrust', 0, 'פשרה חלשה')], { resolve: 0.5 }),
      opt('alternative', 'הגנה פומבית על הבכיר', 'עמידה לצד הבכיר והתקפת הפרקליטות.', { judiciary: 70 },
        [fx('publicTrust', -3, 'חשד לטיוח'), fx('socialCohesion', -1, 'קיטוב')], { resolve: 0.35, vol: 0.55 }),
    ] },
  { id: 'court-ruling', category: 'law', title: 'פסיקת בג"ץ מתעמתת עם הממשלה', severity: 'high', persistent: false,
    background: 'בג"ץ פוסל החלטה ממשלתית מרכזית.', development: 'שרים קוראים להתעלם מהפסיקה; היועצת המשפטית מזהירה.',
    actors: ['otzma', 'rzp', 'likud', 'democrats'], interests: 'חילוקי דעות על סמכות ופרשנות.', publicImplications: 'ההתנגשות מאיימת על שלטון החוק.',
    outcomes: ['ציות', 'התנגשות'],
    options: [
      opt('firm', 'קריאה לבית המשפט לדון מחדש ופרסום מחאה', 'הפגנת התנגדות והגשת בקשה לדיון נוסף.', { judiciary: 70 },
        [fx('publicTrust', -2, 'חשש מהתנגשות'), fx('socialCohesion', -2, 'פולמוס')], { resolve: 0.4, vol: 0.6 }),
      opt('negotiate', 'ציות והצעת חקיקה חלופית', 'קבלת הפסיקה וקידום חקיקה מסודרת.', { judiciary: -20 },
        [fx('publicTrust', 2, 'כיבוד הפסיקה'), fx('socialCohesion', 1, 'הרגעה')], { resolve: 0.75 }),
      opt('alternative', 'ועדה משותפת לבחינת הסמכויות', 'פירוק הסוגיה לתהליך מוסדר.', { judiciary: 20 },
        [fx('publicTrust', 0, 'דחייה')], { resolve: 0.5 }),
    ] },
  // ───────── COALITION ─────────
  { id: 'no-confidence', category: 'coalition', title: 'הצעת אי-אמון בכנסת', severity: 'critical', persistent: false,
    background: 'האופוזיציה מגישה הצעת אי-אמון בממשלה ומחפשת 61 קולות לממשלה חלופית.', development: 'הרוב הקואליציוני רעוע; כל קול חשוב.',
    actors: ['yashar', 'beyachad', 'democrats'], interests: 'האופוזיציה מנסה לפרק את הקואליציה; השותפים מנצלים את הרגע לדרישות.', publicImplications: 'אי-יציבות פוליטית משפיעה על השווקים.',
    outcomes: ['הצבעה מוצלחת', 'כישלון ההצעה'],
    weight: s => (s.currentTurn <= 2 ? 0 : s.indicators.coalitionStability < 35 ? 2.5 : s.indicators.coalitionStability < 50 ? 0.7 : 0.15),
    options: [
      opt('firm', 'משמעת קואליציונית וסנקציות', 'לחץ על חברי קואליציה והזכרת הסכמים.', { security: 20 },
        [fx('publicTrust', -1, 'נתפס כלחץ פוליטי')], { resolve: 0.7, vol: 0.55 }),
      opt('negotiate', 'משא ומתן עם שותפים לקבלת תמיכה', 'ויתורים נקודתיים ושיחות אישיות עם סרבנים.', {},
        [fx('publicTrust', 0, 'פשרה פוליטית')], { resolve: 0.8, vol: 0.35 }),
      opt('alternative', 'הצעת אמון בצירוף קמפיין ציבורי', 'פנייה לציבור ובניית ברית עם אופוזיציה חלקית.', { economy: 10 },
        [fx('publicTrust', 1, 'פתיחות')], { resolve: 0.55, vol: 0.5 }),
    ] },
  { id: 'minister-resignation', category: 'coalition', title: 'התפטרות שר ואיום פרישה', severity: 'high', persistent: false,
    background: 'שר בכיר מתפטר במחאה על מדיניות הממשלה ומאיים לצאת עם סיעתו.', development: 'הפוליטיקאים מתדיינים על ההשלכות.',
    actors: [], interests: 'השר דורש הסכמות; השותפים בוחנים עמדה.', publicImplications: 'עצם ההתפטרות מעיד על חוסר יציבות.',
    outcomes: ['חזרה', 'פרישה'], weight: s => 0.5 + s.indicators.coalitionTension / 40,
    options: [
      opt('firm', 'קבלת ההתפטרות ומינוי מחליף', 'הצבת מחליף נאמן ללא ויתורים.', { security: 15 },
        [fx('publicTrust', -1, 'נראות של חוסר יציבות')], { resolve: 0.7, vol: 0.5 }),
      opt('negotiate', 'שיחה עם השר וקבלת דרישות חלקיות', 'משא ומתן והחזרתו לממשלה.', {},
        [fx('publicTrust', 0, 'פשרה')], { resolve: 0.7, vol: 0.3 }),
      opt('alternative', 'רה-ארגון משרדים', 'חלוקה מחדש של תיקים כדי לספק את הדרישות.', {},
        [fx('publicTrust', 0, 'שינוי מבני בלבד')], { resolve: 0.6, vol: 0.4 }),
    ] },
  { id: 'agreement-dispute', category: 'coalition', title: 'סכסוך על יישום ההסכם הקואליציוני', severity: 'moderate', persistent: false,
    background: 'מפלגה בקואליציה טוענת כי ההסכמים אינם מקוימים ודורשת יישום מיידי.', development: 'מנהיגים נפגשים בלילה כדי למצוא נוסחה.',
    actors: [], interests: 'תביעות להקצאות ולחקיקה מובטחת.', publicImplications: 'ירידה באמון הציבור בהסכמים פוליטיים.',
    outcomes: ['יישום', 'פשרה'], weight: s => 0.4 + s.government.agreements.filter(a => a.fulfilled === null).length * 0.4,
    options: [
      opt('firm', 'דחיית דרישות ללא משא ומתן', 'הצהרה שההסכם מקוים כלשונו.', { security: 10 },
        [fx('publicTrust', 0, 'עמדה נחרצת')], { resolve: 0.5, vol: 0.55 }),
      opt('negotiate', 'לוח זמנים מחייב ליישום', 'פירוט תאריכים והתחייבויות נוספות.', {},
        [fx('publicTrust', 1, 'שקיפות')], { resolve: 0.8 }),
      opt('alternative', 'ועדת מעקב קואליציונית', 'מנגנון בקרה קבוע.', {}, [fx('publicTrust', 0, 'מוסדיות')], { resolve: 0.6 }),
    ] },
  { id: 'terror-incident', category: 'security', title: 'פיגוע ותגובת הממשלה', severity: 'critical', persistent: false,
    background: 'פיגוע קשה מסעיר את הציבור; דרישות לתגובה מיידית.', development: 'הקבינט מתכנס; מערכת הביטחון מציעה אפשרויות.',
    actors: ['otzma', 'rzp', 'yashar'], interests: 'הימין דורש תגובה חריפה; המרכז מזהיר מהידרדרות.', publicImplications: 'ציבור מזועזע ורוצה תשובות.',
    outcomes: ['הרגעה', 'הסלמה'], weight: s => 0.6 + low(s, 'securityCondition'),
    options: [
      opt('firm', 'מבצע מעצרים ופעולת ענישה', 'חיסול התשתית ופעולה נחרצת.', { security: 90, judiciary: 20 },
        [fx('securityCondition', 4, 'הרתעה'), fx('socialCohesion', -2, 'מתיחות עם אוכלוסייה'), fx('intlRelations', -2, 'ביקורת')], { resolve: 0.6, vol: 0.5 }),
      opt('negotiate', 'פעולה מבוקרת בשיתוף גורמי ביטחון ובעלי ברית', 'תיאום עם הרשות והקהילה הבינלאומית.', { security: -10 },
        [fx('securityCondition', 2, 'תיאום מודיעיני'), fx('intlRelations', 2, 'שיתוף פעולה')], { resolve: 0.55 }),
      opt('alternative', 'חיזוק אבטחה והגנה אזרחית', 'מרחבי אבטחה ונוכחות משטרתית מוגברת.', { security: 40 },
        [fx('securityCondition', 3, 'אבטחה משופרת'), fx('infrastructure', 1, 'השקעה במערך אבטחה'), fx('deficit', 0.1, 'עלות')], { resolve: 0.6 }),
    ] },
]

import { MORE_TEMPLATES } from './events2'
import { EVEN_MORE_TEMPLATES } from './events3'
import { EVENT_BATCH_4 } from './events4'
import { EVENT_BATCH_5 } from './events5'
import { EVENT_BATCH_6 } from './events6'
import { EVENT_BATCH_7 } from './events7'
import { EVENT_BATCH_8 } from './events8'
import { CONTEXT_TEMPLATES } from './events9'
import { DIRECTOR_TEMPLATES } from './eventsDirector'
EVENT_TEMPLATES.push(...MORE_TEMPLATES, ...EVEN_MORE_TEMPLATES, ...EVENT_BATCH_4, ...EVENT_BATCH_5, ...EVENT_BATCH_6, ...EVENT_BATCH_7, ...EVENT_BATCH_8, ...CONTEXT_TEMPLATES, ...DIRECTOR_TEMPLATES)

export const TEMPLATE_BY_ID: Record<string, EventTemplate> = Object.fromEntries(EVENT_TEMPLATES.map(t => [t.id, t]))
export const OPTION_KIND_LABEL: Record<OptionKind, string> = { firm: 'פעולה תקיפה', negotiate: 'משא ומתן ופשרה', alternative: 'אסטרטגיה חלופית', custom: 'החלטה מותאמת אישית' }

/** Event templates merged into a surviving twin (templates audit, dedupe pass). Old saves/chains that still name a removed id resolve through this map. */
export const TEMPLATE_ALIAS: Record<string, string> = {
  'bond-downgrade': 'credit-warning', 'startup-exodus': 'tech-exodus', 'oil-price-shock': 'fuel-prices', 'state-comptroller': 'comptroller-report',
  'kashrut-reform': 'rabbinate-reform', 'school-core': 'core-curriculum', 'northern-evacuees': 'northern-rehab', 'media-regulation': 'media-law', 'public-transport': 'rail-collapse',
  'university-funding': 'higher-ed-budget', 'hospital-crisis': 'health-crisis', 'labor-union-strike': 'labor-strike', 'military-procurement': 'defense-procurement', 'coalition-agreement-breach': 'agreement-dispute',
}
export const templateOf = (id: string): EventTemplate | undefined => TEMPLATE_BY_ID[id] ?? TEMPLATE_BY_ID[TEMPLATE_ALIAS[id]]
