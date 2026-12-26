import { z } from 'zod'

export type NarrativeKind = 'headline' | 'eventDescription' | 'speech' | 'dialogue' | 'reaction' | 'newsReport' | 'meeting'
export const KINDS: NarrativeKind[] = ['headline', 'eventDescription', 'speech', 'dialogue', 'reaction', 'newsReport', 'meeting']
/** Only the relevant slice of the world – never the whole state. */
export interface NarrativeContext { [k: string]: string | number | boolean | string[] | undefined; realPerson?: boolean }
const text = z.object({ text: z.string().min(5).max(700) })
export const SCHEMAS = {
  headline: text, eventDescription: text, speech: text, reaction: text, newsReport: text, meeting: text,
  dialogue: z.object({ lines: z.array(z.object({ speaker: z.string().min(1).max(60), text: z.string().min(2).max(300) })).min(1).max(6) }),
} as const
export type NarrativeOut<K extends NarrativeKind> = z.infer<(typeof SCHEMAS)[K]>
export interface NarrativeProvider {
  readonly id: 'anthropic' | 'template'
  generate<T>(kind: NarrativeKind, context: NarrativeContext, schema: z.ZodType<T>): Promise<T>
}
export interface NarrativeSettings { enabled: boolean; apiKey: string; model: string; /** Phase 95: live-meeting provider; Gemini key is device-local like the Claude key */ provider?: 'anthropic' | 'gemini'; geminiKey?: string; geminiModel?: string }
export const DEFAULT_NARRATIVE: NarrativeSettings = { enabled: false, apiKey: '', model: 'claude-haiku-5-5' }
