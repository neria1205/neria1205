import headline from '../../prompts/headline.md?raw'
import eventDescription from '../../prompts/eventDescription.md?raw'
import speech from '../../prompts/speech.md?raw'
import dialogue from '../../prompts/dialogue.md?raw'
import reaction from '../../prompts/reaction.md?raw'
import newsReport from '../../prompts/newsReport.md?raw'
import meeting from '../../prompts/meeting.md?raw'
import rules from '../../prompts/_rules.md?raw'
import type { NarrativeKind } from './types'

/** One Hebrew prompt file per NarrativeKind (/prompts). */
export const PROMPTS: Record<NarrativeKind, string> = { headline, eventDescription, speech, dialogue, reaction, newsReport, meeting }
export const RULES = rules
