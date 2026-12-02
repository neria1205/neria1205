import type { AppData, Domain } from '../types';
import { dayKey, daysBetween } from '../lib/dates';
import { dueQueue } from './srs';
import { computeReadiness } from './readiness';
import { DOMAIN_HE } from './adaptive';

export interface Recommendation {
  id: string;
  title: string;
  reason: string;
  route: string;
}

const DOMAIN_ROUTE: Record<Domain, string> = { vocabulary: '/vocab', reading: '/unseen', logic: '/arena', cobe: '/cobe' };

/** Deterministic, explainable next-step recommendations (most important first). */
export function recommend(data: AppData, now: Date): Recommendation[] {
  const out: Recommendation[] = [];
  const today = dayKey(now);
  if (data.activeSprint) {
    out.push({ id: 'resume', title: 'המשיכו את הספרינט', reason: `נשארו ${data.activeSprint.tasks.length - data.activeSprint.index} משימות בספרינט שהתחלתם.`, route: '/sprint' });
  } else if (!(data.daily[today]?.sprints > 0)) {
    out.push({ id: 'sprint', title: 'ספרינט יומי', reason: 'טרם השלמתם ספרינט היום. הספרינט משלב מנגנונים, קריאה ודיבור לפי נקודות החולשה שלכם.', route: '/sprint' });
  }
  const due = dueQueue(data.vocab, now).length;
  if (due > 0) out.push({ id: 'vocab', title: 'חזרה על מילים', reason: `${due} מילים הגיעו למועד החזרה בחזרה המרווחת.`, route: '/vocab?review=1' });

  const r = computeReadiness(data.attempts, now);
  if (r.weakest) {
    const d = r.domains.find((x) => x.domain === r.weakest)!;
    out.push({ id: `weak-${r.weakest}`, title: `חיזוק: ${DOMAIN_HE[r.weakest]}`, reason: `התחום החלש ביותר כרגע — ${Math.round((d.stats.accuracy ?? 0) * 100)}% דיוק ב-${d.stats.recentAttempts} הניסיונות האחרונים.`, route: DOMAIN_ROUTE[r.weakest] });
  }
  for (const d of r.domains) {
    if (d.stats.attempts < 5 && out.length < 5) {
      out.push({ id: `data-${d.domain}`, title: `התחילו לתרגל ${DOMAIN_HE[d.domain]}`, reason: `יש רק ${d.stats.attempts} ניסיונות בתחום הזה — אין מספיק נתונים כדי להעריך מוכנות.`, route: DOMAIN_ROUTE[d.domain] });
    }
  }
  if (data.profile.examDate) {
    const left = daysBetween(today, data.profile.examDate);
    if (left >= 0 && left <= 21) out.push({ id: 'exam', title: 'סימולציית בחינה', reason: `נותרו ${left} ימים לבחינה — כדאי לתרגל בתנאי זמן אמיתיים.`, route: '/unseen' });
  }
  return out.slice(0, 5);
}
