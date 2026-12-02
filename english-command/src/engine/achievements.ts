import type { AppData } from '../types';
import { PASSAGES } from '../content/passages';
import { COBE_TEMPLATES } from '../content/cobe';

export interface Achievement {
  id: string;
  title: string;
  titleEn: string;
  description: string;
  /** Progress 0..1 for the UI. */
  progress: (d: AppData) => number;
}

const ratio = (v: number, target: number) => Math.max(0, Math.min(1, v / target));
const sprints = (d: AppData) => d.sessions.filter((s) => s.kind === 'sprint').length;
const mastered = (d: AppData) => Object.values(d.vocab).filter((v) => v.status === 'mastered').length;

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-answer', title: 'צעד ראשון', titleEn: 'First Step', description: 'ענו על השאלה הראשונה', progress: (d) => ratio(d.attempts.length, 1) },
  { id: 'answers-100', title: 'מאה תשובות', titleEn: 'Century', description: 'ענו על 100 שאלות', progress: (d) => ratio(d.attempts.length, 100) },
  { id: 'answers-500', title: 'מכונת אימון', titleEn: 'Training Machine', description: 'ענו על 500 שאלות', progress: (d) => ratio(d.attempts.length, 500) },
  { id: 'sprint-1', title: 'ספרינט ראשון', titleEn: 'First Sprint', description: 'השלימו ספרינט יומי', progress: (d) => ratio(sprints(d), 1) },
  { id: 'sprint-10', title: 'עשרה ספרינטים', titleEn: 'Sprint Veteran', description: 'השלימו 10 ספרינטים', progress: (d) => ratio(sprints(d), 10) },
  { id: 'streak-3', title: 'שלושה ימים ברצף', titleEn: '3-Day Streak', description: 'התאמנו 3 ימים ברצף', progress: (d) => ratio(d.streak.best, 3) },
  { id: 'streak-7', title: 'שבוע של משמעת', titleEn: '7-Day Streak', description: 'התאמנו 7 ימים ברצף', progress: (d) => ratio(d.streak.best, 7) },
  { id: 'streak-30', title: 'חודש של משמעת', titleEn: '30-Day Streak', description: 'התאמנו 30 ימים ברצף', progress: (d) => ratio(d.streak.best, 30) },
  { id: 'arena-10', title: 'רצף זירה', titleEn: 'Arena Combo', description: '10 תשובות נכונות ברצף בזירת המנגנונים', progress: (d) => ratio(d.records.bestArenaStreak, 10) },
  { id: 'arena-25', title: 'שליטה בזירה', titleEn: 'Arena Dominance', description: '25 תשובות נכונות ברצף בזירה', progress: (d) => ratio(d.records.bestArenaStreak, 25) },
  { id: 'vocab-25', title: 'אוסף מילים', titleEn: 'Word Collector', description: '25 מילים בבנק האישי', progress: (d) => ratio(Object.keys(d.vocab).length, 25) },
  { id: 'mastered-10', title: 'עשר מילים בשליטה', titleEn: 'Ten Mastered', description: '10 מילים בסטטוס "נשלט"', progress: (d) => ratio(mastered(d), 10) },
  { id: 'unseen-1', title: 'קטע ראשון', titleEn: 'First Unseen', description: 'השלימו קטע קריאה', progress: (d) => ratio(Object.keys(d.unseen).length, 1) },
  { id: 'unseen-all', title: 'כל הקטעים', titleEn: 'Full Library', description: `השלימו את כל ${PASSAGES.length} קטעי הקריאה`, progress: (d) => ratio(PASSAGES.filter((p) => d.unseen[p.id]).length, PASSAGES.length) },
  { id: 'exam-90', title: 'סימולציה מצוינת', titleEn: 'Exam Ace', description: '90% ומעלה בסימולציית בחינה', progress: (d) => ratio(d.sessions.filter((s) => s.kind === 'unseen' && s.meta?.mode === 'exam').reduce((m, s) => Math.max(m, s.total ? s.correct / s.total : 0), 0), 0.9) },
  { id: 'cobe-1', title: 'הקול הראשון', titleEn: 'First Words', description: 'השלימו אימון דיבור', progress: (d) => ratio(d.cobeSessions.length, 1) },
  { id: 'cobe-10', title: 'דובר בטוח', titleEn: 'Confident Speaker', description: 'השלימו 10 אימוני דיבור', progress: (d) => ratio(d.cobeSessions.length, 10) },
  { id: 'profile-complete', title: 'מוכנים לראיון', titleEn: 'Interview Ready', description: 'כתבו תשובה אישית לכל נושאי ה-COBE', progress: (d) => ratio(new Set(d.cobeAnswers.filter((a) => a.text.trim().length > 20).map((a) => a.topic)).size, COBE_TEMPLATES.length) },
  { id: 'custom-1', title: 'מאמן עצמאי', titleEn: 'Self Coach', description: 'צרו תרגיל מטקסט משלכם', progress: (d) => ratio(d.customTexts.length, 1) },
  { id: 'xp-1000', title: 'אלף XP', titleEn: '1,000 XP', description: 'צברו 1,000 XP', progress: (d) => ratio(d.xp.total, 1000) },
  { id: 'xp-5000', title: 'חמשת אלפים XP', titleEn: '5,000 XP', description: 'צברו 5,000 XP', progress: (d) => ratio(d.xp.total, 5000) },
];

/** Returns ids of achievements that are complete but not yet unlocked. */
export function newlyUnlocked(d: AppData): Achievement[] {
  return ACHIEVEMENTS.filter((a) => !d.achievements[a.id] && a.progress(d) >= 1);
}
