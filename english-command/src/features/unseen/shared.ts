import { useApp } from '../../state/context';
import { PASSAGE_BY_ID } from '../../content/passages';
import type { Passage, UnseenMode } from '../../types';

export function keywordCheck(answer: string, expected: string[]): { found: string[]; missing: string[] } {
  const a = answer.toLowerCase();
  const found = expected.filter((k) => a.includes(k.toLowerCase()));
  return { found, missing: expected.filter((k) => !found.includes(k)) };
}

export const MODE_INFO: Record<UnseenMode, { title: string; desc: string }> = {
  guided: { title: 'תרגול מודרך', desc: 'פסקה אחר פסקה, עם רמזים, תרגום מילים בלחיצה והסברים אחרי כל שאלה.' },
  independent: { title: 'תרגול עצמאי', desc: 'קריאת הקטע כולו ומענה בלי רמזים ובלי תרגום. הסבר מוצג אחרי כל תשובה.' },
  exam: { title: 'סימולציית בחינה', desc: 'זמן מוגבל, כל השאלות בבת אחת, ללא תרגומים, רמזים או משוב עד ההגשה.' },
};

export function usePassage(id: string): Passage | null {
  const { data } = useApp();
  return PASSAGE_BY_ID[id] ?? data.customTexts.find((c) => c.passage.id === id)?.passage ?? null;
}
