import type { EffectKey, OptionKind, Stance } from '../types'
import type { EventTemplate } from './events'
import { analyzeGovernment } from '../engine/context'
import { majorityInfo } from '../engine/coalition'

type Opt = EventTemplate['options'][number]
const fx = (key: EffectKey, delta: number, reason: string) => ({ key, delta, reason })
function opt(kind: OptionKind, title: string, description: string, stance: Stance, effects: ReturnType<typeof fx>[],
  o: { resolve?: number; vol?: number; fulfills?: string } = {}): Opt {
  return { kind, title, description, stance, effects, resolveChance: o.resolve ?? 0.6, volatility: o.vol ?? 0.3, fulfills: o.fulfills }
}

export const CONTEXT_TEMPLATES: EventTemplate[] = [
  { id: 'ctx-haredi-conscription', category: 'coalition', title: 'מחלוקת קואליציונית על גיוס חרדים', severity: 'high', persistent: true,
    background: 'בקואליציה יושבות יחד מפלגות חרדיות ומפלגות הדורשות שוויון בנטל.', development: 'שותפים מאיימים להצביע נגד הצעת החוק של השותף האחר.',
    actors: ['utj', 'shas', 'beiteinu', 'yashar'], interests: 'פטור ושוויון בנטל.', publicImplications: 'קיטוב דתי-חילוני.', outcomes: ['הסכמה', 'פירוק'],
    weight: s => (analyzeGovernment(s).includesHaredi && s.parties.some(p => ['beiteinu', 'yashar', 'beyachad', 'democrats'].includes(p.id) && s.government.coalitionPartyIds.includes(p.id))) ? 2.2 : 0,
    options: [
      opt('firm', 'הצבת תנאי גיוס מחייב', 'אכיפה.', { security: 60, religion: -50 }, [fx('socialCohesion', -1.5, 'מחאה חרדית'), fx('securityCondition', 1, 'כוח אדם')], { resolve: 0.5, vol: 0.6 }),
      opt('negotiate', 'מתווה גיוס הדרגתי ומסלולי שירות', 'פשרה.', { religion: 5 }, [fx('socialCohesion', 0.6, 'הסכמה'), fx('securityCondition', 0.4, 'כוח אדם')], { resolve: 0.6, vol: 0.4 }),
      opt('alternative', 'דחיית ההחלטה והקמת ועדה', 'דחייה.', { religion: 25 }, [fx('publicTrust', -0.6, 'חשש מדחיינות')], { resolve: 0.5, vol: 0.3 }),
    ] },
  { id: 'ctx-external-arab-support', category: 'coalition', title: 'מפלגה ערבית בתמיכה חיצונית מאיימת להימנע', severity: 'high', persistent: true,
    background: 'תמיכה חיצונית של מפלגה ערבית מותנית בהתחייבויות שטרם קוימו.', development: 'ראשי המפלגה מאיימים להימנע בהצבעה קרובה.',
    actors: ['raam', 'jointlist', 'yashar'], interests: 'תקציבים ושוויון מול התנגדות הימין לתלות.', publicImplications: 'מתח בין שותפות לשיח לאומי.', outcomes: ['הסכמה', 'הימנעות'],
    weight: s => analyzeGovernment(s).hasArabSupport === 'external' ? 2.2 : 0,
    options: [
      opt('firm', 'סירוב להתחייבויות חדשות', 'עמדה.', { security: 40 }, [fx('socialCohesion', -0.8, 'פגיעה בציבור הערבי'), fx('publicTrust', -0.4, 'חשש לקריסת התמיכה')], { resolve: 0.45, vol: 0.6 }),
      opt('negotiate', 'משא ומתן על תקציב, שוויון וביטחון אישי', 'הסכמות.', { security: -15, economy: -20 }, [fx('socialCohesion', 1.2, 'מענה'), fx('deficit', 0.2, 'עלות')], { resolve: 0.65, vol: 0.4 }),
      opt('alternative', 'התחייבות לחקיקה אזרחית בלבד', 'הצעה ממוקדת.', { economy: -10 }, [fx('socialCohesion', 0.6, 'הצעה ממוקדת')], { resolve: 0.55, vol: 0.3 }),
    ] },
  { id: 'ctx-arab-in-coalition', category: 'coalition', title: 'מפלגה ערבית בקואליציה – סערה ציבורית', severity: 'critical', persistent: false,
    background: 'הכללת מפלגה ערבית בקואליציה מעוררת תגובות חריפות ומגוונות.', development: 'שותפים בקואליציה דורשים הגבלות.',
    actors: ['raam', 'jointlist', 'yashar', 'likud'], interests: 'שותפות מול זהות לאומית.', publicImplications: 'פולמוס ציבורי חריף.', outcomes: ['יישוב', 'התפרקות'],
    weight: s => analyzeGovernment(s).hasArabSupport === 'coalition' ? 1.8 : 0,
    options: [
      opt('firm', 'הגנה על השותפות כצעד היסטורי', 'עמדה.', { security: -20 }, [fx('socialCohesion', -1.5, 'קיטוב'), fx('publicTrust', 0.3, 'עקביות')], { resolve: 0.5, vol: 0.7 }),
      opt('negotiate', 'הסכם קואליציוני על הגבלות ותחומי אחריות', 'פשרה.', {  }, [fx('socialCohesion', 0.4, 'פשרה')], { resolve: 0.6, vol: 0.5 }),
      opt('alternative', 'העברה לתמיכה חיצונית', 'הפחתת חיכוך.', {  }, [fx('socialCohesion', 0.3, 'הפחתת חיכוך')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'ctx-minority-vote', category: 'coalition', title: 'משא ומתן לפני הצבעה על חוק מרכזי בממשלת מיעוט', severity: 'high', persistent: false,
    background: 'ממשלת המיעוט תלויה בהימנעויות ובתמיכה מותנית של מפלגות מחוץ לקואליציה.', development: 'סיכון להפסד בהצבעה.',
    actors: ['yashar', 'likud', 'raam'], interests: 'רוב מקרי מול תנאי תמיכה.', publicImplications: 'אי-יציבות פרלמנטרית.', outcomes: ['מעבר', 'כישלון'],
    weight: s => majorityInfo(s).minority ? 2.4 : 0,
    options: [
      opt('firm', 'הצבעה ללא פשרות', 'סיכון.', {  }, [fx('publicTrust', -0.4, 'חשש מכישלון')], { resolve: 0.4, vol: 0.7 }),
      opt('negotiate', 'פשרה עם התומכים מבחוץ', 'הסכמות.', {  }, [fx('publicTrust', 0.4, 'פשרה')], { resolve: 0.7, vol: 0.4 }),
      opt('alternative', 'פיצול החוק והצבעה נפרדת', 'מניעת כישלון.', {  }, [fx('publicTrust', 0.2, 'ניהול סיכונים')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'ctx-unity-ideology', category: 'coalition', title: 'התנגשות אידיאולוגית בממשלת אחדות', severity: 'moderate', persistent: false,
    background: 'שותפים מקצוות המפה מתעמתים סביב מדיניות שנויה במחלוקת.', development: 'כל צד מאיים להתפרק.',
    actors: ['likud', 'yashar', 'democrats', 'rzp'], interests: 'עקביות אידיאולוגית מול שותפות.', publicImplications: 'ציבור מפוצל.', outcomes: ['פשרה', 'משבר'],
    weight: s => { const l = analyzeGovernment(s).labels; return l.includes('ממשלת אחדות לאומית') || l.includes('ממשלה חוצת-אידיאולוגיות') ? 1.8 : 0 },
    options: [
      opt('firm', 'הכרעה לטובת צד אחד', 'הכרעה.', { security: 50 }, [fx('socialCohesion', -1, 'קיטוב'), fx('publicTrust', -0.4, 'שותפות נסדקת')], { resolve: 0.5, vol: 0.6 }),
      opt('negotiate', 'מתווה ביניים בהסכמה', 'פשרה.', {  }, [fx('socialCohesion', 0.5, 'פשרה')], { resolve: 0.7, vol: 0.4 }),
      opt('alternative', 'העברת הנושא להכרעת הממשלה בהצבעה', 'הליך.', {  }, [fx('publicTrust', 0.2, 'הליך')], { resolve: 0.6, vol: 0.3 }),
    ] },
  { id: 'ctx-ministry-demand', category: 'coalition', title: 'שותף דורש תיקים נוספים', severity: 'moderate', persistent: false,
    background: 'מפלגה בקואליציה מקבלת מעט תיקים ביחס למשקלה ודורשת תיקון.', development: 'התיקים מתחלקים בין שותפים אחרים.',
    actors: ['shas', 'utj', 'otzma', 'rzp', 'beiteinu'], interests: 'כוח מול הסכם.', publicImplications: 'תחושת סחטנות.', outcomes: ['הסכמה', 'משבר'],
    weight: s => (s.government.coalitionPartyIds.length > 2 ? 0.8 : 0),
    options: [
      opt('firm', 'סירוב והגנה על החלוקה', 'עמדה.', {  }, [fx('publicTrust', 0.1, 'אי-שינוי')], { resolve: 0.5, vol: 0.6 }),
      opt('negotiate', 'מו"מ על חילופי תיקים', 'פשרה.', {  }, [fx('publicTrust', 0.3, 'פשרה')], { resolve: 0.75, vol: 0.3 }),
      opt('alternative', 'הוספת סגני שרים ותפקידים', 'הרחבה.', {  }, [fx('deficit', 0.1, 'עלות')], { resolve: 0.7, vol: 0.3 }),
    ] },
  { id: 'ctx-diplomatic-win', category: 'foreign', title: 'הישג דיפלומטי מתקבל בברכה בקרב קבוצות שונות', severity: 'moderate', persistent: false,
    background: 'הסכם דיפלומטי זוכה לתמיכה חלקית משני צדי המפה.', development: 'האופוזיציה מבקשת קרדיט.',
    actors: ['yashar', 'likud'], interests: 'הישג מול ביקורת.', publicImplications: 'תמיכה רחבה למרות ביקורת אידיאולוגית.', outcomes: ['בריאות ציבורית', 'ביקורת'],
    weight: s => s.indicators.intlRelations > 60 ? 1.4 : 0.2,
    options: [
      opt('firm', 'הצגת ההישג כהצלחת הממשלה', 'הצהרה.', {  }, [fx('publicTrust', 1, 'הישג'), fx('intlRelations', 1, 'חיזוק')], { resolve: 0.8, vol: 0.3 }),
      opt('negotiate', 'שיתוף האופוזיציה בקרדיט', 'ריסון.', {  }, [fx('publicTrust', 1.2, 'הוגנות'), fx('socialCohesion', 0.6, 'שיתוף')], { resolve: 0.8, vol: 0.3 }),
      opt('alternative', 'בניית על ההישג ליוזמות נוספות', 'המשך.', { economy: 15 }, [fx('investment', 1, 'ציפיות'), fx('intlRelations', 1.5, 'מומנטום')], { resolve: 0.7, vol: 0.3 }),
    ] },
  { id: 'ctx-popular-initiative', category: 'society', title: 'יוזמה ממשלתית זוכה לתמיכה ציבורית רחבה', severity: 'low', persistent: false,
    background: 'יוזמה חברתית זוכה לתמיכה בציבורים רבים אך לביקורת אידיאולוגית.', development: 'הממשלה מחליטה כיצד לקדם.',
    actors: ['democrats', 'yashar', 'likud'], interests: 'יישום מול ביקורת.', publicImplications: 'תמיכה רחבה.', outcomes: ['הצלחה', 'שחיקה'],
    weight: s => s.indicators.publicSupport > 55 ? 1.2 : 0.3,
    options: [
      opt('firm', 'קידום מהיר בחקיקה', 'מהירות.', { economy: -20 }, [fx('socialCohesion', 1, 'תמיכה'), fx('publicTrust', 0.6, 'ביצוע')], { resolve: 0.8, vol: 0.3 }),
      opt('negotiate', 'שיתוף ארגונים ומחנות בתהליך', 'הסכמה.', {  }, [fx('socialCohesion', 1.2, 'שותפות'), fx('publicTrust', 0.5, 'שיתוף')], { resolve: 0.8, vol: 0.3 }),
      opt('alternative', 'פיילוט והרחבה', 'זהירות.', {  }, [fx('publicTrust', 0.4, 'זהירות')], { resolve: 0.7, vol: 0.3 }),
    ] },
]
