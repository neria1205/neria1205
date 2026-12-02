// ---------- Shared domain types for ENGLISH COMMAND ----------

/** The four learning domains tracked by the adaptive engine and statistics. */
export type Domain = 'vocabulary' | 'reading' | 'logic' | 'cobe';
export const DOMAINS: Domain[] = ['vocabulary', 'reading', 'logic', 'cobe'];

export type Difficulty = 1 | 2 | 3;

// ---------- Content: mechanism terms ----------

export type TermCategory =
  | 'contrast'
  | 'cause-effect'
  | 'addition'
  | 'example'
  | 'sequence'
  | 'conclusion'
  | 'comparison'
  | 'condition'
  | 'reference'
  | 'question-word'
  | 'academic'
  | 'opinion';

export interface MechanismTerm {
  id: string;
  term: string;
  hebrew: string;
  category: TermCategory;
  difficulty: Difficulty;
  example: string;
  /** Hebrew explanation of how the term typically appears in exam questions/passages. */
  examUsage: string;
}

// ---------- Content: reading passages ----------

export interface Paragraph {
  id: string;
  text: string;
  /** Three candidate main ideas (English); exactly one is correct. */
  mainIdeaOptions: [string, string, string];
  mainIdeaAnswer: 0 | 1 | 2;
  /** Hebrew explanation of why the correct main idea is correct. */
  mainIdeaExplanation: string;
}

export type QuestionKind = 'mcq' | 'short';

export interface PassageQuestionBase {
  id: string;
  kind: QuestionKind;
  prompt: string;
  /** Index (0-based) of the paragraph that contains the answer. */
  paragraphIndex: number;
  /** Words in the prompt that matter for locating the answer. */
  keywords: string[];
  /** Hebrew explanation shown after answering. */
  explanation: string;
  /** Question-logic skill this item exercises (e.g. detail, inference, reference). */
  skill: QuestionSkill;
}

export type QuestionSkill =
  | 'detail'
  | 'main-idea'
  | 'inference'
  | 'reference'
  | 'vocabulary-in-context'
  | 'cause-effect'
  | 'purpose'
  | 'contrast';

export interface PassageMcq extends PassageQuestionBase {
  kind: 'mcq';
  options: string[];
  answer: number;
}

export interface PassageShort extends PassageQuestionBase {
  kind: 'short';
  modelAnswer: string;
  /** Keywords expected in a good answer (used for a transparent keyword check only). */
  answerKeywords: string[];
}

export type PassageQuestion = PassageMcq | PassageShort;

export type PassageTopic =
  | 'history'
  | 'geopolitics'
  | 'sports'
  | 'maritime'
  | 'technology'
  | 'science'
  | 'leadership'
  | 'mystery'
  | 'custom';

export type ContentSource = 'original-practice' | 'user-text';

export interface Passage {
  id: string;
  title: string;
  topic: PassageTopic;
  difficulty: Difficulty;
  source: ContentSource;
  paragraphs: Paragraph[];
  questions: PassageQuestion[];
  /** Passage-specific glossary (lower-case word -> Hebrew). */
  glossary: Record<string, string>;
  /** Present for user-created exercises: explains the generator limits. */
  generatorNote?: string;
}

// ---------- Content: COBE ----------

export type CobeTopicId =
  | 'background'
  | 'education'
  | 'leadership'
  | 'interests'
  | 'hobbies'
  | 'experience'
  | 'future';

export interface CobeTemplate {
  id: CobeTopicId;
  titleHe: string;
  question: string;
  guidanceHe: string;
  /** Sentence frames with blanks for the learner to complete with their own facts. */
  frames: string[];
}

export type PhraseGroupId =
  | 'opening'
  | 'opinion'
  | 'explaining'
  | 'examples'
  | 'comparing'
  | 'video'
  | 'concluding';

export interface PhraseGroup {
  id: PhraseGroupId;
  titleHe: string;
  phrases: { en: string; he: string }[];
}

export type CobePromptKind = 'personal' | 'scenario';

export interface CobePrompt {
  id: string;
  kind: CobePromptKind;
  topic: CobeTopicId | 'scenario';
  question: string;
  /** For scenarios: a written description that replaces the video clip. */
  scenario?: string;
  tipsHe: string;
  difficulty: Difficulty;
}

// ---------- User data ----------

export type VocabStatus = 'new' | 'learning' | 'needs_review' | 'learned' | 'mastered';

export type VocabSource = 'mechanism' | 'unseen' | 'manual' | 'sprint' | 'basics';

export interface VocabError {
  at: string; // ISO date-time
  context: string;
}

export interface VocabItem {
  id: string;
  term: string;
  hebrew: string;
  example: string;
  source: VocabSource;
  /** Optional reference (passage id / mechanism term id). */
  sourceRef?: string;
  createdAt: string;
  updatedAt: string;
  status: VocabStatus;
  /** SRS ladder position (0 = new). */
  level: number;
  nextReview: string; // ISO date-time
  lastReviewed?: string;
  successfulRecalls: number;
  /** Session id of the last successful recall (recalls only count once per session). */
  lastRecallSession?: string;
  errorHistory: VocabError[];
}

export interface Attempt {
  id: string;
  at: string;
  domain: Domain;
  /** Stable id of the exercise item (term id, passage question id, prompt id…). */
  itemId: string;
  correct: boolean;
  /** Partial credit for self-assessed tasks, 0..1. */
  score: number;
  responseMs: number;
  hintUsed: boolean;
  difficulty: Difficulty;
  sessionId: string;
  /** Sub-skill (question skill / term category) for weak-area analysis. */
  skill?: string;
}

export interface ItemStat {
  attempts: number;
  correct: number;
  /** Consecutive correct answers. */
  streak: number;
  lastSeen: string;
  lastCorrect: boolean;
  /** Distinct calendar days on which the item was answered correctly. */
  correctDays: string[];
  hints: number;
}

export interface XpEvent {
  key: string;
  at: string;
  amount: number;
  reason: string;
}

export interface DailyLog {
  xp: number;
  activeMs: number;
  answers: number;
  sprints: number;
  cobeXpSessions: number;
  answerXp: number;
}

export type SessionKind = 'sprint' | 'arena' | 'unseen' | 'cobe' | 'vocab-review';

export interface SessionRecord {
  id: string;
  kind: SessionKind;
  startedAt: string;
  endedAt: string;
  durationMs: number;
  correct: number;
  total: number;
  xp: number;
  meta?: Record<string, string | number | boolean>;
}

export interface PersonalAnswer {
  id: string;
  topic: CobeTopicId;
  text: string;
  updatedAt: string;
}

export interface CobeSelfCheck {
  answeredQuestion: boolean;
  usedLinking: boolean;
  gaveExamples: boolean;
  spokeContinuously: boolean;
  stayedOnTopic: boolean;
  usedFullTime: boolean;
}

export interface CobeSessionRecord {
  id: string;
  at: string;
  promptId: string;
  speakingMs: number;
  recorded: boolean;
  selfCheck: CobeSelfCheck;
  score: number; // 0..100 transparent self-assessment score
  transcriptWords?: number;
  linkingDetected?: number;
}

export interface UnseenProgress {
  bestScore: number; // 0..100
  completions: number;
  lastMode: UnseenMode;
  lastAt: string;
}

export type UnseenMode = 'guided' | 'independent' | 'exam';

// ---------- Sprint ----------

export type SprintTask =
  | { type: 'mechanism'; termId: string; format: MechanismFormat; reason: string }
  | { type: 'vocab-review'; vocabId: string; reason: string }
  | { type: 'reading'; passageId: string; questionIds: string[]; reason: string }
  | { type: 'cobe'; promptId: string; reason: string };

export type MechanismFormat = 'meaning' | 'completion' | 'context' | 'question-type' | 'reverse';

export interface SprintState {
  id: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
  tasks: SprintTask[];
  index: number;
  results: { correct: boolean; score: number }[];
  elapsedMs: number;
  paused: boolean;
  /** Timestamp when current running segment started (null while paused). */
  runningSince: string | null;
  xpEarned: number;
  targetMinutes: number;
}

// ---------- Settings & profile ----------

export type FontScale = 'sm' | 'md' | 'lg' | 'xl';
export type MotionPref = 'system' | 'reduce' | 'full';

export interface Settings {
  sound: boolean;
  fontScale: FontScale;
  motion: MotionPref;
  questionFirst: boolean;
  transcription: boolean;
}

/** Self-reported starting level: beginners get the from-zero track first. */
export type Level = 'beginner' | 'basic' | 'exam';

export interface BasicsProgress {
  bestScore: number; // 0..100
  completions: number;
  lastAt: string;
}

export interface Profile {
  level: Level | null;
  displayName: string;
  examDate: string | null; // YYYY-MM-DD
  dailyTargetMinutes: number;
}

export interface Records {
  bestArenaStreak: number;
  bestUnseenScore: number;
  bestCobeScore: number;
  fastestSprintMs: number | null;
  longestDailyStreak: number;
  bestDayXp: number;
}

export interface CustomTextRecord {
  id: string;
  createdAt: string;
  passage: Passage;
}

export interface AppData {
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
  profile: Profile;
  settings: Settings;
  vocab: Record<string, VocabItem>;
  attempts: Attempt[];
  itemStats: Record<string, ItemStat>;
  xp: { total: number; events: XpEvent[]; keys: Record<string, true> };
  streak: { current: number; best: number; lastActiveDate: string | null };
  daily: Record<string, DailyLog>;
  sessions: SessionRecord[];
  activeSprint: SprintState | null;
  achievements: Record<string, string>;
  records: Records;
  cobeAnswers: PersonalAnswer[];
  cobeSessions: CobeSessionRecord[];
  unseen: Record<string, UnseenProgress>;
  customTexts: CustomTextRecord[];
  basics: Record<string, BasicsProgress>;
}
