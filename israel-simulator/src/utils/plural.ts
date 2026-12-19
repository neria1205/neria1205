/** Hebrew count phrase. `many` uses `{n}` as the number placeholder. 1 → one, 2 → two, otherwise many. */
export interface HePlural { one: string; two: string; many: string }
export const hePlural = (n: number, f: HePlural): string => (n === 1 ? f.one : n === 2 ? f.two : f.many.replace('{n}', String(n)))
export const TEMPLATE_REPLIES: HePlural = { one: 'תשובת תבנית אחת', two: 'שתי תשובות תבנית', many: '{n} תשובות תבנית' }
export const MODEL_CALLS: HePlural = { one: 'קריאה אחת למודל', two: 'שתי קריאות למודל', many: '{n} קריאות למודל' }
