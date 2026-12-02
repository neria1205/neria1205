import type { CobeSelfCheck } from '../types';
import { LINKING_PATTERNS } from '../content/cobe';

export const SELF_CHECK_ITEMS: { key: keyof CobeSelfCheck; label: string; tip: string }[] = [
  { key: 'answeredQuestion', label: 'עניתי על השאלה שנשאלה', tip: 'פתחו במשפט שעונה ישירות על השאלה, ורק אחר כך הרחיבו.' },
  { key: 'usedLinking', label: 'השתמשתי בביטויי קישור (because, however, for example…)', tip: 'בחרו מראש 3 ביטויים מבנק הביטויים והכניסו אותם לתשובה.' },
  { key: 'gaveExamples', label: 'נתתי דוגמה או פרט מוחשי', tip: 'הוסיפו "For example, …" עם סיפור קצר או פרט אמיתי מחייכם.' },
  { key: 'spokeContinuously', label: 'דיברתי ברצף בלי עצירות ארוכות', tip: 'אם נתקעתם, השתמשו בביטוי מילוי כמו "Let me think…" והמשיכו.' },
  { key: 'stayedOnTopic', label: 'נשארתי בנושא', tip: 'חזרו למילות המפתח של השאלה במשפט הסיכום.' },
  { key: 'usedFullTime', label: 'ניצלתי את רוב הזמן (60 שניות ומעלה)', tip: 'תכננו 3 חלקים: תשובה, הסבר + דוגמה, סיכום. זה ממלא דקה וחצי בקלות.' },
];

/** Transparent self-assessment score: share of checklist items marked true (0–100). */
export function selfCheckScore(sc: CobeSelfCheck): number {
  const vals = SELF_CHECK_ITEMS.map((i) => sc[i.key]);
  return Math.round((vals.filter(Boolean).length / vals.length) * 100);
}

export function selfCheckFeedback(sc: CobeSelfCheck): string[] {
  return SELF_CHECK_ITEMS.filter((i) => !sc[i.key]).map((i) => i.tip);
}

export function emptySelfCheck(): CobeSelfCheck {
  return { answeredQuestion: false, usedLinking: false, gaveExamples: false, spokeContinuously: false, stayedOnTopic: false, usedFullTime: false };
}

export interface TranscriptInfo {
  words: number;
  linking: string[];
  wordsPerMinute: number | null;
}

/**
 * Counts words and linking expressions in a browser-generated transcript.
 * This is a simple text count only — it does not evaluate pronunciation,
 * grammar or fluency, and transcription accuracy varies.
 */
export function analyzeTranscript(text: string, speakingMs: number): TranscriptInfo {
  const clean = text.toLowerCase();
  const words = (clean.match(/[a-z']+/g) ?? []).length;
  const linking = LINKING_PATTERNS.filter((p) => new RegExp(`\\b${p.replace(/ /g, '\\s+')}\\b`).test(clean));
  const wordsPerMinute = speakingMs >= 10_000 ? Math.round(words / (speakingMs / 60_000)) : null;
  return { words, linking, wordsPerMinute };
}
