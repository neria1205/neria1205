import { MECHANISM_TERMS } from './mechanisms';
import { GENERAL_DICTIONARY } from './dictionaryData';

/** Irregular inflections -> base form. */
const IRREGULAR: Record<string, string> = {
  was: 'be', were: 'be', is: 'be', are: 'be', been: 'be', am: 'be',
  had: 'have', has: 'have', did: 'do', does: 'do', done: 'do',
  sank: 'sink', sunk: 'sink', took: 'take', taken: 'take', brought: 'bring',
  fell: 'fall', fallen: 'fall', became: 'become', began: 'begin', begun: 'begin',
  found: 'find', thought: 'think', left: 'leave', kept: 'keep', ran: 'run',
  won: 'win', held: 'hold', sent: 'send', led: 'lead', shot: 'shoot',
  flew: 'fly', flown: 'fly', said: 'say', made: 'make', knew: 'know', known: 'know',
  seen: 'see', saw: 'see', taught: 'teach', built: 'build', lost: 'lose',
  broke: 'break', broken: 'break', came: 'come', went: 'go', gone: 'go',
  got: 'get', gave: 'give', given: 'give', told: 'tell', felt: 'feel',
  meant: 'mean', paid: 'pay', set: 'set', spread: 'spread', stuck: 'stick',
  children: 'child', men: 'man', women: 'woman', people: 'person',
  better: 'good', best: 'good', worse: 'bad', worst: 'bad',
  slept: 'sleep', stood: 'stand', understood: 'understand', wrote: 'write', written: 'write',
  rose: 'rise', risen: 'rise', grew: 'grow', grown: 'grow', drew: 'draw', chose: 'choose',
  spoke: 'speak', spoken: 'speak', met: 'meet', heard: 'hear', lay: 'lie', lies: 'lie',
};

export function normalizeWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/^[^a-z]+|[^a-z']+$/g, '')
    .replace(/'s$/, '')
    .replace(/'$/, '');
}

/** Generates candidate base forms for a word (deterministic, rule-based). */
export function lemmaCandidates(word: string): string[] {
  const w = normalizeWord(word);
  if (!w) return [];
  const out = new Set<string>([w]);
  if (IRREGULAR[w]) out.add(IRREGULAR[w]);
  const add = (s: string) => {
    if (s.length >= 2) out.add(s);
  };
  if (w.endsWith('ies')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('es')) add(w.slice(0, -2));
  if (w.endsWith('s') && !w.endsWith('ss')) add(w.slice(0, -1));
  if (w.endsWith('ied')) add(w.slice(0, -3) + 'y');
  if (w.endsWith('ed')) {
    add(w.slice(0, -2));
    add(w.slice(0, -1));
    // doubled consonant: stopped -> stop
    if (w.length > 4 && w[w.length - 3] === w[w.length - 4]) add(w.slice(0, -3));
  }
  if (w.endsWith('ing')) {
    add(w.slice(0, -3));
    add(w.slice(0, -3) + 'e');
    if (w.length > 5 && w[w.length - 4] === w[w.length - 5]) add(w.slice(0, -4));
  }
  if (w.endsWith('ly')) {
    add(w.slice(0, -2));
    if (w.endsWith('ily')) add(w.slice(0, -3) + 'y');
  }
  if (w.endsWith('er')) {
    add(w.slice(0, -2));
    add(w.slice(0, -1));
  }
  if (w.endsWith('est')) add(w.slice(0, -3));
  return [...out];
}

const MECH_SINGLE: Record<string, string> = Object.fromEntries(
  MECHANISM_TERMS.filter((t) => !t.term.includes(' ') && !t.term.includes('…')).map((t) => [
    t.term.toLowerCase(),
    t.hebrew,
  ]),
);

export interface LookupResult {
  word: string;
  /** The dictionary headword that matched (may be a base form). */
  headword: string;
  hebrew: string;
  source: 'glossary' | 'mechanism' | 'general';
}

/**
 * Offline dictionary lookup. Order: passage glossary, mechanism database,
 * general curated dictionary. Returns null if no entry exists — the UI must
 * then say so honestly and offer manual entry.
 */
export function lookupWord(raw: string, glossary?: Record<string, string>): LookupResult | null {
  const word = normalizeWord(raw);
  if (!word) return null;
  const candidates = lemmaCandidates(word);
  for (const c of candidates) {
    if (glossary && glossary[c]) return { word, headword: c, hebrew: glossary[c], source: 'glossary' };
  }
  for (const c of candidates) {
    if (MECH_SINGLE[c]) return { word, headword: c, hebrew: MECH_SINGLE[c], source: 'mechanism' };
  }
  for (const c of candidates) {
    if (GENERAL_DICTIONARY[c]) return { word, headword: c, hebrew: GENERAL_DICTIONARY[c], source: 'general' };
  }
  return null;
}

/** Splits text into word and non-word tokens, preserving everything. */
export function tokenize(text: string): { t: string; word: boolean }[] {
  const parts = text.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*|[^A-Za-z]+/g) ?? [];
  return parts.map((t) => ({ t, word: /^[A-Za-z]/.test(t) }));
}
