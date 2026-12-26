import type { DecisionOption, EffectKey, GameState, OptionKind, Stance } from '../types'
import type { EventTemplate } from './events'

/** Phase D-C: events whose likelihood and cast come from the live political state (coalition mood, actors' agendas, local anger, margin). All fictional. */
const fx = (key: EffectKey, delta: number, reason: string) => ({ key, delta, reason })
function opt(kind: OptionKind, title: string, description: string, stance: Stance, effects: ReturnType<typeof fx>[],
  o: { resolve?: number; vol?: number; partyFx?: DecisionOption['partyFx'] } = {}): Omit<DecisionOption, 'id'> {
  return { kind, title, description, stance, effects, resolveChance: o.resolve ?? 0.6, volatility: o.vol ?? 0.3, partyFx: o.partyFx }
}
const unhappy = (s: GameState) => s.parties.filter(p => s.government.coalitionPartyIds.includes(p.id) && p.satisfaction < 48).sort((a, b) => a.satisfaction - b.satisfaction)
const retaliators = (s: GameState) => Object.values(s.director?.agendas ?? {}).filter(a => a.goal === 'retaliate')
const pn = (s: GameState, id: string) => { const p = s.parties.find(x => x.id === id); return p?.shortName || p?.hebrewName || id }

export const DIRECTOR_TEMPLATES: EventTemplate[] = [
  { id: 'coalition-crumbling', category: 'coalition', title: 'הקואליציה מתפוררת', severity: 'high', persistent: true,
    background: 'כמה שותפים בקואליציה מאיימים להתנגד לתקציב או לחוק מרכזי, וטוענים שהממשלה מתעלמת מהם.',
    development: 'הסיעות המאוכזבות מתאמות עמדות, וההצבעה הקרובה בסכנה.',
    actors: [], dynActors: s => unhappy(s).slice(0, 3).map(p => p.id),
    interests: 'כל שותף רוצה להוכיח לבוחריו שהוא משיג תמורה, ולהימנע מהאשמה בקריסה.', publicImplications: 'ממשלה שנראית נחלשת מאבדת אמון ומחזקת את קריאות האופוזיציה לבחירות.',
    outcomes: ['הסדרה', 'הסלמה', 'קריסה'],
    weight: s => unhappy(s).length >= 2 ? 1.5 + unhappy(s).length * 1.6 + s.indicators.coalitionTension / 40 : 0.15,
    why: s => unhappy(s).slice(0, 3).map(p => `${p.shortName || p.hebrewName}: שביעות הרצון נמוכה (${Math.round(p.satisfaction)})`).concat(s.indicators.coalitionTension > 50 ? [`המתח הקואליציוני גבוה (${Math.round(s.indicators.coalitionTension)})`] : []),
    options: [
      opt('negotiate', 'לנהל משא ומתן על פשרה', 'פגישות סגורות עם כל סיעה. איטי ולא מרגש, אבל מצמצם נזק.', {}, [fx('publicTrust', 0.3, 'נראות של יציבות')], { resolve: 0.65, vol: 0.3, partyFx: [{ who: 'actors', k: 'satisfaction', d: 5 }, { who: 'actors', k: 'loyalty', d: 3 }] }),
      opt('alternative', 'להציע ויתורים פוליטיים נוספים', 'תיקים, תקציבים והבטחות חקיקה למפלגות המאוכזבות. עובד מהר ויקר, ושותפים אחרים יבחינו.', {}, [fx('publicTrust', -0.8, 'נתפס כקניית שקט')], { resolve: 0.8, vol: 0.35, partyFx: [{ who: 'actors', k: 'satisfaction', d: 12 }, { who: 'actors', k: 'loyalty', d: 6 }, { who: 'coalition', k: 'satisfaction', d: -2 }] }),
      opt('firm', 'לאתגר את הסרבנים בפומבי', 'ללכת על עימות ולהציג אותם כמי שמסכנים את הממשלה. מועיל אם הציבור איתכם, מסוכן אם לא.', { security: 5 }, [fx('publicTrust', 0.4, 'נחרצות')], { resolve: 0.45, vol: 0.6, partyFx: [{ who: 'actors', k: 'loyalty', d: -7 }, { who: 'actors', k: 'satisfaction', d: -4 }, { who: 'actors', k: 'unity', d: -3 }] }),
      opt('firm', 'לדרוש מיו"ר המפלגה לאכוף משמעת', 'לחץ על ההנהגה לרסן את הסרבנים בתוך הסיעה. מחזק את ההנהגה, ומשאיר חשבון פתוח.', {}, [fx('publicTrust', -0.2, 'לחץ מאחורי הקלעים')], { resolve: 0.55, vol: 0.45, partyFx: [{ who: 'actors', k: 'unity', d: 5 }, { who: 'actors', k: 'satisfaction', d: -3 }] }),
      opt('alternative', 'לתת למשבר להסלים', 'לא לעשות כלום ולראות מי יתקפל. חוסך משאבים, ומשאיר את הסיכון על השולחן.', {}, [fx('publicTrust', -0.5, 'חוסר מעש')], { resolve: 0.25, vol: 0.7, partyFx: [{ who: 'actors', k: 'loyalty', d: -4 }, { who: 'actors', k: 'satisfaction', d: -3 }] }),
    ] },
  { id: 'leader-revenge', category: 'coalition', title: 'מנהיג פגוע מפעיל לחץ', severity: 'moderate', persistent: false,
    background: 'מנהיג מפלגה שהרגיש מושפל או שהבטחה לו לא קוימה מתחיל להתנגד בגלוי ולהדליף ביקורת.',
    development: 'הסיפור מתפרסם בעיתונים, ושותפים אחרים בוחנים אם להצטרף.',
    actors: [], dynActors: s => retaliators(s).slice(0, 1).map(a => a.partyId),
    interests: 'המנהיג רוצה פיצוי והכרה, ואחרים בודקים אם כדאי להצטרף.', publicImplications: 'סכסוך אישי נתפס כסימן לחולשה ולחוסר יושר פוליטי.',
    outcomes: ['פיוס', 'התרחבות הסכסוך'],
    weight: s => retaliators(s).length ? 2.5 + retaliators(s).length : 0,
    why: s => retaliators(s).slice(0, 2).map(a => `${s.politicians.find(p => p.id === a.personId)?.name ?? ''} (${pn(s, a.partyId)}): ${a.reason}`),
    options: [
      opt('negotiate', 'פגישת פיוס אישית', 'להקשיב ולהציע פיצוי סמלי. דורש זמן, אך בונה אמון מחדש.', {}, [fx('publicTrust', 0.2, 'פיוס')], { resolve: 0.7, vol: 0.3, partyFx: [{ who: 'actors', k: 'satisfaction', d: 8 }, { who: 'actors', k: 'loyalty', d: 5 }] }),
      opt('firm', 'להתעלם ולהמשיך', 'לא להעניק חשיבות. עלול להיתפס כהתנשאות.', {}, [fx('publicTrust', -0.4, 'התעלמות')], { resolve: 0.4, vol: 0.5, partyFx: [{ who: 'actors', k: 'loyalty', d: -5 }] }),
      opt('alternative', 'לגייס שותף מקורב לתווך', 'להפעיל מתווך שמכבדים. סיכוי בינוני, ושומר על הפנים.', {}, [fx('publicTrust', 0.1, 'תיווך')], { resolve: 0.6, vol: 0.35, partyFx: [{ who: 'actors', k: 'satisfaction', d: 4 }] }),
    ] },
  { id: 'kingmaker-party', category: 'coalition', title: 'מפלגה קטנה הופכת לבעלת הכרעה', severity: 'moderate', persistent: false,
    background: 'מרווח הקואליציה כה צר שמפלגה קטנה אחת יכולה להכריע כל הצבעה.',
    development: 'ראשי המפלגה מבינים את כוחם ומציגים דרישות גבוהות.',
    actors: [], dynActors: s => { const co = s.parties.filter(p => s.government.coalitionPartyIds.includes(p.id)).sort((a, b) => a.seats - b.seats); return co.slice(0, 1).map(p => p.id) },
    interests: 'המפלגה הקטנה רוצה להפוך את הכוח למשרות ולחקיקה לפני שהמרווח משתנה.', publicImplications: 'הציבור רואה זנב שמטלטל את הכלב, וזה פוגע באמון בהסכמים.',
    outcomes: ['העברת הכוח', 'הרחבת הקואליציה'],
    weight: s => { const m = (s.government.coalitionPartyIds.reduce((a, id) => a + (s.parties.find(p => p.id === id)?.seats ?? 0), 0)) - 60; return m <= 3 ? 2.2 : 0.1 },
    why: () => ['מרווח הקואליציה צר – כל מפלגה קטנה יכולה להכריע'],
    options: [
      opt('negotiate', 'להיענות לדרישות חלקיות', 'חלוקת כוח בסיסית. מייצבת את הקואליציה בטווח הקצר, אך מגדילה ציפיות.', {}, [fx('publicTrust', -0.3, 'ויתור')], { resolve: 0.75, vol: 0.3, partyFx: [{ who: 'actors', k: 'satisfaction', d: 9 }, { who: 'actors', k: 'loyalty', d: 5 }, { who: 'coalition', k: 'satisfaction', d: -2 }] }),
      opt('firm', 'לדחות ולנסות להרחיב קואליציה', 'לחפש שותף נוסף ולצמצם את התלות. מסוכן אם לא יצליח.', {}, [fx('publicTrust', 0.1, 'עצמאות')], { resolve: 0.45, vol: 0.55, partyFx: [{ who: 'actors', k: 'loyalty', d: -6 }] }),
      opt('alternative', 'ליצור מנגנון הכרעה קבוע', 'הסכם חלוקת סמכויות שמגביל את כוח הוטו. מסובך אבל יציב.', {}, [fx('publicTrust', 0.2, 'מוסדיות')], { resolve: 0.6, vol: 0.3, partyFx: [{ who: 'actors', k: 'satisfaction', d: 3 }, { who: 'actors', k: 'unity', d: 2 }] }),
    ] },
  { id: 'local-goes-national', category: 'society', title: 'סכסוך מקומי הופך לנושא לאומי', severity: 'moderate', persistent: true,
    background: 'ראש רשות מקומית מתלונן על הזנחה של הממשלה, וההתנגשות מגיעה לכותרות ולמליאה.',
    development: 'עוד ראשי רשויות מצטרפים וקוראים לתקציב נפרד.',
    actors: [], interests: 'ראשי הרשויות בונים בסיס לאומי; הממשלה חוששת מתקדים.', publicImplications: 'ציבור רחב רואה פער בין הפריפריה למרכז.',
    outcomes: ['הסדרה', 'התרחבות'],
    weight: s => { const l = Object.values(s.nation?.local ?? {}); const bad = l.filter(x => x.satisfaction < 42).length; return bad >= 2 ? 1.2 + bad * 0.6 : 0.1 },
    why: s => { const l = Object.values(s.nation?.local ?? {}).filter(x => x.satisfaction < 42); return l.slice(0, 3).map(x => `${x.id.replace('l-', '')}: שביעות רצון מקומית נמוכה (${Math.round(x.satisfaction)})`) },
    options: [
      opt('negotiate', 'קרן מענקים לרשויות', 'מענק מידי. מרגיע ומסמן שהממשלה מקשיבה, ויקר.', {}, [fx('socialCohesion', 1, 'הקשבה'), fx('publicTrust', 0.4, 'תגובה')], { resolve: 0.7, vol: 0.3 }),
      opt('firm', 'לדחות ולהפנות לתהליך התקציב', 'לא להיכנע ללחץ. מונע תקדים, אך מגביר כעס.', {}, [fx('socialCohesion', -1, 'תחושת הזנחה')], { resolve: 0.45, vol: 0.5 }),
      opt('alternative', 'אסטרטגיית פריפריה ארוכת טווח', 'תוכנית רב-שנתית ותיאום עם הרשויות. איטית, אך מצמצמת פערים.', {}, [fx('infrastructure', 1, 'השקעה'), fx('socialCohesion', 0.5, 'תוכנית')], { resolve: 0.6, vol: 0.3 }),
    ] },
]
