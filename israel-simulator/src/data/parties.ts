import type { Party, Politician, Positions } from '../types'

/**
 * DEFAULT STARTING DATABASE — "initial game assumptions" (source: 'assumption').
 * Seat counts, leaders and positions are configurable starting values, NOT verified election results.
 * Leader names are the publicly reported leaders at time of writing and must be re-verified before
 * being treated as fact. The ONLY place default party colours are defined is this file; every
 * component reads colours through utils/partyColors.ts.
 */
const P = (security: number, economy: number, religion: number, judiciary: number): Positions =>
  ({ security, economy, religion, judiciary })

interface PartySeed {
  id: string; name: string; shortName: string; hebrewName: string; color: string; seats: number
  ideology: string; spectrum: number; positions: Positions; unity: number; ambition: number
  leader: { id: string; name: string; personality: string; ambitions: string }
  hist?: { knesset: number; seats: number }[]
  mps: { id: string; name: string; position: string }[]
}

const seeds: PartySeed[] = [
  { id: 'likud', name: 'Likud', shortName: 'הליכוד', hebrewName: 'הליכוד', color: '#2364AA', seats: 27,
    ideology: 'ימין לאומי-ליברלי', spectrum: 70, positions: P(70, 50, 20, 70), unity: 72, ambition: 55,
    leader: { id: 'p-netanyahu', name: 'בנימין נתניהו', personality: 'פרגמטי, מנוסה, חשדן כלפי יריבים פנימיים', ambitions: 'המשך כהונה כראש ממשלה' },
    hist: [{ knesset: 25, seats: 32 }],
    mps: [{ id: 'p-likud-1', name: 'ח"כ גל ברקן (פיקטיבי)', position: 'חבר כנסת' }, { id: 'p-likud-2', name: 'ח"כ רונן שמעוני (פיקטיבי)', position: 'חבר כנסת' }, { id: 'p-likud-3', name: 'ח"כ מיכל אלדר (פיקטיבית)', position: 'חברת כנסת' }] },
  { id: 'yashar', name: 'Yashar!', shortName: 'ישר!', hebrewName: 'ישר!', color: '#243C70', seats: 21,
    ideology: 'מרכז ממלכתי', spectrum: 45, positions: P(25, 10, -30, -50), unity: 70, ambition: 70,
    leader: { id: 'p-eisenkot', name: 'גדי איזנקוט', personality: 'ממלכתי, זהיר, בעל סמכות ביטחונית', ambitions: 'הקמת ממשלה חלופית' },
    mps: [{ id: 'p-yashar-1', name: 'ח"כ אורי שלום (פיקטיבי)', position: 'חבר כנסת' }, { id: 'p-yashar-2', name: 'ח"כ נעמה קורן (פיקטיבית)', position: 'חברת כנסת' }, { id: 'p-yashar-3', name: 'ח"כ יובל דגן (פיקטיבי)', position: 'חבר כנסת' }] },
  { id: 'beyachad', name: 'Beyachad', shortName: 'ביחד', hebrewName: 'ביחד', color: '#13A6A0', seats: 12,
    ideology: 'ימין-מרכז', spectrum: 52, positions: P(40, 45, -20, -20), unity: 66, ambition: 75,
    leader: { id: 'p-bennett', name: 'נפתלי בנט', personality: 'שאפתן, טכנוקרט, נועז', ambitions: 'ראשות ממשלה' },
    mps: [{ id: 'p-beyachad-1', name: 'ח"כ דור אשכנזי (פיקטיבי)', position: 'חבר כנסת' }, { id: 'p-beyachad-2', name: 'ח"כ שירה לוי-רון (פיקטיבית)', position: 'חברת כנסת' }] },
  { id: 'jointlist', name: 'Joint List', shortName: 'הרשימה המשותפת', hebrewName: 'הרשימה המשותפת', color: '#24834B', seats: 11,
    ideology: 'לאומית-ערבית / חברתית', spectrum: 12, positions: P(-80, -50, 10, -60), unity: 60, ambition: 35,
    leader: { id: 'p-odeh', name: 'איימן עודה', personality: 'נחרץ, רטורי, מגשר פנים-ערבי', ambitions: 'השפעה על סדר היום החברתי-אזרחי' },
    mps: [{ id: 'p-jl-1', name: 'ח"כ סאמי חדאד (פיקטיבי)', position: 'חבר כנסת' }, { id: 'p-jl-2', name: 'ח"כ ליאן נאסר (פיקטיבית)', position: 'חברת כנסת' }] },
  { id: 'democrats', name: 'The Democrats', shortName: 'הדמוקרטים', hebrewName: 'הדמוקרטים', color: '#D63845', seats: 8,
    ideology: 'שמאל סוציאל-דמוקרטי', spectrum: 10, positions: P(-70, -70, -80, -80), unity: 74, ambition: 50,
    leader: { id: 'p-golan', name: 'יאיר גולן', personality: 'ישיר, חד, בעל רקע צבאי', ambitions: 'חיזוק גוש השמאל' },
    mps: [{ id: 'p-dem-1', name: 'ח"כ תמר גולדברג (פיקטיבית)', position: 'חברת כנסת' }, { id: 'p-dem-2', name: 'ח"כ אמיר רז (פיקטיבי)', position: 'חבר כנסת' }] },
  { id: 'raam', name: "Ra'am", shortName: 'רע"מ', hebrewName: 'הרשימה הערבית המאוחדת (רע"מ)', color: '#16834B', seats: 8,
    ideology: 'אסלאמי-שמרני פרגמטי', spectrum: 30, positions: P(-30, -20, 60, -10), unity: 82, ambition: 40,
    leader: { id: 'p-abbas', name: 'מנסור עבאס', personality: 'פרגמטי, מוכן לפשרות תמורת הישגים לציבורו', ambitions: 'תקציבים והכרה לחברה הערבית' },
    hist: [{ knesset: 25, seats: 5 }],
    mps: [{ id: 'p-raam-1', name: 'ח"כ וליד סבאח (פיקטיבי)', position: 'חבר כנסת' }, { id: 'p-raam-2', name: 'ח"כ הנא יוסף (פיקטיבית)', position: 'חברת כנסת' }] },
  { id: 'beiteinu', name: 'Yisrael Beiteinu', shortName: 'ישראל ביתנו', hebrewName: 'ישראל ביתנו', color: '#2876C7', seats: 7,
    ideology: 'ימין חילוני-לאומי', spectrum: 58, positions: P(65, 30, -85, -20), unity: 78, ambition: 45,
    leader: { id: 'p-liberman', name: 'אביגדור ליברמן', personality: 'חריף, עצמאי, עוין לשילוב חרדי-מפלגתי', ambitions: 'חילון הממשל ושמירת עצמאות' },
    hist: [{ knesset: 25, seats: 6 }],
    mps: [{ id: 'p-yb-1', name: 'ח"כ אלכס פרידמן (פיקטיבי)', position: 'חבר כנסת' }, { id: 'p-yb-2', name: 'ח"כ אנה קוגן (פיקטיבית)', position: 'חברת כנסת' }] },
  { id: 'utj', name: 'United Torah Judaism', shortName: 'יהדות התורה', hebrewName: 'יהדות התורה', color: '#563A8A', seats: 7,
    ideology: 'חרדית', spectrum: 80, positions: P(30, -20, 100, 60), unity: 85, ambition: 25,
    leader: { id: 'p-gafni', name: 'משה גפני', personality: 'נוקשה בעקרונות, ותיק, מיומן בתביעות תקציביות', ambitions: 'שמירת עולם התורה ופטור מגיוס' },
    hist: [{ knesset: 25, seats: 7 }],
    mps: [{ id: 'p-utj-1', name: 'ח"כ יעקב הורוביץ (פיקטיבי)', position: 'חבר כנסת' }, { id: 'p-utj-2', name: 'ח"כ אליעזר ווייס (פיקטיבי)', position: 'חבר כנסת' }] },
  { id: 'otzma', name: 'Otzma Yehudit', shortName: 'עוצמה יהודית', hebrewName: 'עוצמה יהודית', color: '#E6B52D', seats: 7,
    ideology: 'ימין קיצוני', spectrum: 95, positions: P(100, 10, 40, 90), unity: 76, ambition: 70,
    leader: { id: 'p-benGvir', name: 'איתמר בן גביר', personality: 'פופוליסט, קרבי, תובעני', ambitions: 'השפעה על המשטרה והביטחון הפנימי' },
    mps: [{ id: 'p-otz-1', name: 'ח"כ צבי מלכה (פיקטיבי)', position: 'חבר כנסת' }, { id: 'p-otz-2', name: 'ח"כ לימור אבני (פיקטיבית)', position: 'חברת כנסת' }] },
  { id: 'shas', name: 'Shas', shortName: 'ש"ס', hebrewName: 'ש"ס', color: '#E87524', seats: 6,
    ideology: 'חרדית-ספרדית / חברתית', spectrum: 78, positions: P(35, -30, 90, 50), unity: 88, ambition: 35,
    leader: { id: 'p-deri', name: 'אריה דרעי', personality: 'מיומן, פרגמטי, מנהל משא ומתן קשוח', ambitions: 'משרדים חברתיים ותקציבי ציבור' },
    hist: [{ knesset: 25, seats: 11 }],
    mps: [{ id: 'p-shas-1', name: 'ח"כ משה כהן (פיקטיבי)', position: 'חבר כנסת' }, { id: 'p-shas-2', name: 'ח"כ יוסף אזולאי (פיקטיבי)', position: 'חבר כנסת' }] },
  { id: 'rzp', name: 'Religious Zionist Party – Zehut', shortName: 'הציונות הדתית – זהות', hebrewName: 'הציונות הדתית – זהות', color: '#D88B25', seats: 6,
    ideology: 'ציונות דתית / ימין', spectrum: 92, positions: P(95, 40, 80, 85), unity: 68, ambition: 60,
    leader: { id: 'p-smotrich', name: 'בצלאל סמוטריץ\'', personality: 'אידאולוג, תקיף, ממוקד התיישבות וכלכלה', ambitions: 'שליטה בתקציבי התיישבות ובכלכלה' },
    mps: [{ id: 'p-rzp-1', name: 'ח"כ אורית הלוי (פיקטיבית)', position: 'חברת כנסת' }, { id: 'p-rzp-2', name: 'ח"כ נתנאל ברק (פיקטיבי)', position: 'חבר כנסת' }] },
]

const rel = (): Record<string, number> => ({})

export function defaultParties(): Party[] {
  return seeds.map(s => ({
    id: s.id, name: s.name, shortName: s.shortName, hebrewName: s.hebrewName, leaderId: s.leader.id,
    color: s.color, seats: s.seats, ideology: s.ideology, spectrum: s.spectrum, positions: { ...s.positions },
    popularity: Math.round((s.seats / 120) * 1000) / 10, unity: s.unity, loyalty: 70, satisfaction: 70,
    ambition: s.ambition, status: 'supportive' as const,
    history: [...(s.hist ?? []).map(h => ({ ...h, source: 'verified' as const })), { knesset: 26, seats: s.seats, source: 'assumption' as const }],
    reasonLog: [], source: 'assumption' as const,
  }))
}

export function defaultPoliticians(): Politician[] {
  const out: Politician[] = []
  for (const s of seeds) {
    out.push({
      id: s.leader.id, name: s.leader.name, partyId: s.id, position: 'יו"ר המפלגה', ambitions: s.leader.ambitions,
      loyalty: 70, popularity: 40 + Math.round(s.seats * 1.2), influence: 40 + Math.round(s.seats * 2), leadership: 70,
      personality: s.leader.personality, relationships: rel(), rivalries: [], positions: { ...s.positions },
      redLines: [], history: [], source: 'assumption',
    })
    for (const m of s.mps) {
      out.push({
        id: m.id, name: m.name, partyId: s.id, position: m.position, ambitions: 'קידום במפלגה',
        loyalty: 60 + (m.id.length % 20), popularity: 25 + (m.id.length % 20), influence: 20 + (m.id.length % 15), leadership: 45,
        personality: 'דמות פיקטיבית ליצירת עומק במשחק', relationships: rel(), rivalries: [],
        positions: { ...s.positions }, redLines: [], history: [], source: 'fictional',
      })
    }
  }
  return out
}
