import type { Passage } from '../../types';
import { convoy, gps, marathon, printing, suez } from './set-a';
import { antikythera, deadSea, maryCeleste, shackleton, sleep } from './set-b';

/** Built-in ORIGINAL practice passages (not official exam material). */
export const PASSAGES: Passage[] = [
  printing,
  marathon,
  suez,
  gps,
  sleep,
  maryCeleste,
  deadSea,
  convoy,
  shackleton,
  antikythera,
];

export const PASSAGE_BY_ID: Record<string, Passage> = Object.fromEntries(PASSAGES.map((p) => [p.id, p]));

export const TOPIC_LABELS: Record<Passage['topic'], string> = {
  history: 'היסטוריה',
  geopolitics: 'גאופוליטיקה',
  sports: 'ספורט',
  maritime: 'אסטרטגיה ימית',
  technology: 'טכנולוגיה',
  science: 'מדע',
  leadership: 'מנהיגות',
  mystery: 'תעלומה',
  custom: 'טקסט אישי',
};
