import type { z } from 'zod'
import type { NarrativeContext, NarrativeKind, NarrativeProvider } from './types'

const S = (v: unknown, d = '') => (v === undefined || v === null ? d : String(v))
/** Deterministic offline provider: always works, no network, no randomness (default in tests). */
export class TemplateProvider implements NarrativeProvider {
  readonly id = 'template' as const
  async generate<T>(kind: NarrativeKind, c: NarrativeContext, schema: z.ZodType<T>): Promise<T> { return schema.parse(this.make(kind, c)) }
  make(kind: NarrativeKind, c: NarrativeContext): unknown {
    switch (kind) {
      case 'headline': return { text: `${S(c.outlet, 'חדשות הערב (בדיוני)')}: ${S(c.topic, 'סערה פוליטית')} – ${S(c.detail, 'הכנסת עוקבת בדריכות')}` }
      case 'eventDescription': return { text: `${S(c.title, 'אירוע')}: ${S(c.background, 'המצב מתפתח')} ${S(c.development, '')}`.trim().slice(0, 600) }
      case 'speech': return { text: `${S(c.speaker, 'דובר/ת')} ממפלגת ${S(c.party, '-')} אמר/ה: "${S(c.topic, 'עלינו לפעול בנושא')} – זה הזמן להכרעה."` }
      case 'reaction': return { text: `${S(c.speaker, 'דובר/ת')} (${S(c.party, '-')}) הגיב/ה ל${S(c.topic, 'התפתחות')}: "אנחנו עוקבים ונפעל לפי האחריות הציבורית."` }
      case 'dialogue': return { lines: [{ speaker: S(c.a, 'דובר/ת א׳'), text: `מה דעתך על ${S(c.topic, 'המצב')}?` }, { speaker: S(c.b, 'דובר/ת ב׳'), text: 'צריך לראות לאן הרוח נושבת בכנסת.' }] }
      case 'meeting': return { text: S(c.engineLine, `${S(c.npc, 'הדמות')} מקשיב/ה ומשיב/ה בקצרה.`) }
      case 'newsReport': return { text: `${S(c.outlet, 'חדשות הערב (בדיוני)')} מדווח: ${S(c.topic, 'התפתחות פוליטית')}. ${S(c.detail, '')} המשחק סאטירי ובדיוני.`.trim() }
    }
  }
}
