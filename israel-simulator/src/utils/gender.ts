/** Phase 67: apply the player's gender to Hebrew slash forms ("אלוף/ה", "כלכלן/ית", "עיתונאי/ת"). No gender (legacy saves) keeps the slash form. */
export type Gender = 'm' | 'f'
export function gnd(text: string, g?: Gender): string {
  if (!g) return text
  return text.replace(/([֐-׿"']+)\/([֐-׿]+)/g, (_m, base: string, suf: string) => {
    if (g === 'm') return base
    const FIN: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }
    return base.slice(0, -1) + (FIN[base.slice(-1)] ?? base.slice(-1)) + suf
  })
}
export const RANDOM_FIRST: Record<Gender, string[]> = { m: ['איתן', 'יובל', 'נדב', 'עומר', 'אורי', 'דוד', 'אסף', 'רועי', 'גיל', 'עידו'], f: ['נועה', 'מיכל', 'תמר', 'שירה', 'הילה', 'ענבר', 'רונית', 'דנה', 'יעל', 'ליאור'] }
export const RANDOM_LAST = ['אלון', 'שרון', 'ברק', 'גולן', 'כרמל', 'מזרחי', 'לביא', 'סער', 'רגב', 'נחום']
