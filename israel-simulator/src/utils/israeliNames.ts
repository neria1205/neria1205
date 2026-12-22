/** Shared generator of unique, realistic Israeli names (fictional people only). Deterministic: the same `existing` set + seed give the same name. */
export type NameGender = 'male' | 'female'
const FIRST_M = ['נועם', 'אורי', 'עידו', 'גל', 'יובל', 'אסף', 'עמית', 'רן', 'איתי', 'תום', 'דור', 'שחר', 'ארז', 'אלון', 'מתן', 'רועי', 'ליאור', 'אבי', 'דניאל', 'יונתן', 'אייל', 'גיא', 'ניר', 'עומר', 'שי', 'אילן', 'בועז', 'עמוס', 'זיו', 'אביב', 'ירון', 'נדב', 'הדר', 'שלומי', 'אופיר', 'ערן', 'מאור', 'יהונתן', 'רפאל', 'אליהו', 'משה', 'אברהם', 'דוד', 'חיים', 'יוסי', 'מנחם', 'טל', 'עדן', 'אמיר', 'רותם']
const FIRST_F = ['מיכל', 'שירה', 'דנה', 'תמר', 'הילה', 'ליאת', 'נועה', 'ענת', 'רוני', 'יעל', 'מורן', 'עדי', 'אורית', 'קרן', 'שרון', 'מאיה', 'ליאורה', 'שירי', 'אביגיל', 'רחל', 'שני', 'טלי', 'גלית', 'אורלי', 'סיגל', 'נטע', 'הדס', 'ורד', 'לילך', 'מירב', 'עינב', 'רותם', 'אילנה', 'דפנה', 'שרה', 'מרים', 'חנה', 'לימור', 'אפרת', 'קורל', 'ליאן', 'סהר', 'אלה', 'נגה', 'יערה', 'עופרה', 'בר', 'גילה', 'סמדר', 'ריקי']
const LAST = ['אלמוג', 'נריה', 'שלגי', 'ורדימון', 'כרמלי', 'הדרי', 'סלעי', 'זמיר', 'עינבר', 'טלמור', 'גבעתי', 'פרחי', 'שמרוני', 'אופק', 'לוינשטיין', 'ברקת', 'דגן', 'אלקיים', 'קורן', 'אריאלי', 'טסלר', 'דרורי', 'צור', 'שמש', 'גולן', 'ברק', 'נחום', 'פרידמן', 'שפירא', 'אברמוביץ', 'מזרחי', 'אוחיון', 'בוזגלו', 'חדד', 'ביטון', 'דהאן', 'אזולאי', 'עמר', 'בן-דוד', 'בן-שמעון', 'הרשקוביץ', 'רוזן', 'קפלן', 'שטרן', 'ארד', 'נבון', 'ליבוביץ', 'אשכול', 'גלעד', 'סגל', 'מנור', 'יערי', 'פלד', 'שגב', 'עוז', 'רביב', 'כספי', 'וקנין', 'דיין', 'חזן', 'טובי', 'ממן', 'אסולין', 'גבאי', 'שושן', 'ברוכים', 'לביא', 'נוימן', 'פישר', 'רז', 'שחם', 'תמיר']
const hash = (str: string) => { let x = 2166136261; for (let i = 0; i < str.length; i++) { x ^= str.charCodeAt(i); x = Math.imul(x, 16777619) } return x >>> 0 }
const step = (x: number) => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; return x >>> 0 }
export const hebrewInitials = (name: string): string => { const w = name.replace(/\([^)]*\)/g, ' ').replace(/[^א-תA-Za-z\s-]/g, '').split(/[\s]+/).filter(Boolean); return w.length > 1 ? w[0][0] + w[w.length - 1][0].replace('-', '') : (w[0] ?? '').slice(0, 2) }
/** `seed` (number or string) picks the starting point; the first free combination from there is returned. */
export function generateUniqueIsraeliName(existingNames: Set<string>, gender?: NameGender, seed: number | string = existingNames.size): { name: string; gender: NameGender; initials: string } {
  let x = (typeof seed === 'string' ? hash(seed) : seed >>> 0) || 1
  x = step(x); const g: NameGender = gender ?? (x % 2 === 0 ? 'male' : 'female'); const firsts = g === 'male' ? FIRST_M : FIRST_F
  const total = firsts.length * LAST.length
  let i = x % total
  for (let n = 0; n < total; n++, i = (i + 7) % total) { // 7 is coprime with the pool sizes → walks every combination
    const name = `${firsts[i % firsts.length]} ${LAST[Math.floor(i / firsts.length) % LAST.length]}`
    if (!existingNames.has(name)) return { name, gender: g, initials: hebrewInitials(name) }
  }
  const name = `${firsts[x % firsts.length]} ${LAST[x % LAST.length]} ${existingNames.size + 1}`
  return { name, gender: g, initials: hebrewInitials(name) }
}
