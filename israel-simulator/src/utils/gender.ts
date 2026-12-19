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

/** Gender only the words that follow the player's own name ("דנה כהן עמד/ה בהבטחה"), never other people's. */
export function selfGnd(text: string, name: string | undefined, g?: Gender): string {
  if (!g || !name || !text.includes(name)) return text
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return text.replace(new RegExp(`(${esc}\\s+)([֐-׿"']+/[֐-׿]+(?:\\s+[֐-׿"']+/[֐-׿]+)?)`, 'g'), (_m, pre: string, w: string) => pre + gnd(w, g))
}
