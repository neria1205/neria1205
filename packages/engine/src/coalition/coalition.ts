import { content } from '@ipg/content';
import { createRng } from '../core/rng';
import type { EngineError, Explained, GameState } from '../core/types';

export interface CoalitionParty {
  key: string;
  name: string;
  shortName: string;
  color: string;
  seats: number;
  bloc: string;
  ideology: Record<string, number>;
  coreSegments: string[];
  rivals: string[];
  partners: string[];
}
export type Agreement = 'none' | 'coalition' | 'outside' | 'refused';
export interface CoalitionMetrics {
  satisfaction: Record<string, number>;
  exitRisk: Record<string, number>;
  disputes: number;
  margin: number;
  fallRisk: number;
  publicTrust: number;
}
export interface CoalitionState {
  seed: number;
  round: number;
  maxRounds: number;
  parties: CoalitionParty[];
  formateur: string;
  portfolios: Record<string, string | null>;
  budget: Record<string, number>;
  guidelines: string[];
  agreements: Record<string, Agreement>;
  log: Array<{ round: number; partyKey: string; result: Agreement | 'withdrew'; textHe: string }>;
  status: 'negotiating' | 'formed' | 'failed';
  outcome?: {
    kind: 'majority' | 'minority' | 'unity';
    coalitionSeats: number;
    outsideSeats: number;
    metrics: CoalitionMetrics;
  };
}
export type CoalitionCommand =
  | { type: 'ASSIGN'; portfolioId: string; partyKey: string | null }
  | { type: 'BUDGET'; partyKey: string; amount: number }
  | { type: 'GUIDELINE'; guidelineId: string; on: boolean }
  | { type: 'NEGOTIATE'; partyKey: string; mode: 'coalition' | 'outside' }
  | { type: 'BREAK'; partyKey: string }
  | { type: 'FINALIZE' }
  | { type: 'PASS_MANDATE' };

export const MAJORITY = 61; // 120 seats; majority is 61 (arithmetic, not a legal date or threshold)
export const BUDGET_POOL = 100;
const MAX_ROUNDS = 12;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function partiesFromScenario(seatsByKey?: Record<string, number>): CoalitionParty[] {
  return content.scenarios.israel2026.parties.map((p) => ({
    key: p.key,
    name: p.name,
    shortName: p.shortName,
    color: p.color,
    seats: seatsByKey?.[p.key] ?? p.seats26,
    bloc: p.bloc,
    ideology: p.ideology,
    coreSegments: p.coreSegments,
    rivals: p.rivals,
    partners: p.partners,
  }));
}

/** Seats from a finished israel2026 game (keys, not ids). Undefined for other scenarios or before the election. */
export function partiesFromGame(s: GameState): CoalitionParty[] | undefined {
  const k = s.elections['knesset'];
  if (s.meta.scenarioId !== 'israel2026' || !k) return undefined;
  const byKey: Record<string, number> = {};
  for (const p of Object.values(s.parties)) byKey[p.key] = k.seats[p.id] ?? 0;
  return partiesFromScenario(byKey).filter((p) => p.seats > 0);
}

export function startCoalition(
  parties: CoalitionParty[],
  formateur: string,
  seed: number,
): CoalitionState {
  if (!parties.some((p) => p.key === formateur)) throw new Error('unknown formateur');
  const agreements: Record<string, Agreement> = {};
  for (const p of parties) agreements[p.key] = p.key === formateur ? 'coalition' : 'none';
  const portfolios: Record<string, string | null> = {};
  for (const pf of content.coalition.portfolios) portfolios[pf.id] = null;
  return {
    seed,
    round: 0,
    maxRounds: MAX_ROUNDS,
    parties,
    formateur,
    portfolios,
    budget: {},
    guidelines: [],
    agreements,
    log: [],
    status: 'negotiating',
  };
}

const party = (s: CoalitionState, key: string): CoalitionParty => {
  const p = s.parties.find((x) => x.key === key);
  if (!p) throw new Error(`party ${key}`);
  return p;
};
const interest = (p: CoalitionParty, pf: (typeof content.coalition.portfolios)[number]): number => {
  const axis = Math.max(
    0,
    ...Object.entries(pf.axes).map(([a, w]) => w * (Math.abs(p.ideology[a] ?? 0) / 100)),
  );
  const seg = pf.segments.some((x) => p.coreSegments.includes(x)) ? 0.4 : 0;
  return clamp(0.2 + 0.8 * axis + seg, 0.2, 1);
};
export const coalitionSeats = (s: CoalitionState): number =>
  s.parties.filter((p) => s.agreements[p.key] === 'coalition').reduce((a, p) => a + p.seats, 0);
export const outsideSeats = (s: CoalitionState): number =>
  s.parties.filter((p) => s.agreements[p.key] === 'outside').reduce((a, p) => a + p.seats, 0);

/** How willing a party is to sign, with a full breakdown. >= 0 accepts (>= -0.2 for outside support). */
export function scoreOffer(
  s: CoalitionState,
  partyKey: string,
  mode: 'coalition' | 'outside' = 'coalition',
): Explained<number> {
  const p = party(s, partyKey);
  const f = party(s, s.formateur);
  const breakdown: Explained<number>['breakdown'] = [];
  const add = (label: string, delta: number): void => {
    breakdown.push({ label, delta: Math.round(delta * 100) / 100 });
  };
  if (mode === 'coalition') {
    const E = (p.seats / MAJORITY) * 38;
    const V = content.coalition.portfolios
      .filter((pf) => s.portfolios[pf.id] === partyKey)
      .reduce((a, pf) => a + pf.weight * interest(p, pf), 0);
    add('תיקים', clamp(1.4 * (V / Math.max(E, 1) - 0.7), -1.5, 1));
  }
  const B = s.budget[partyKey] ?? 0;
  add('תקציב לצרכי המפלגה', clamp(0.8 * (B / Math.max(p.seats * 1.5, 1)) - 0.3, -0.3, 0.6));
  let gl = 0;
  let objection = 0;
  for (const gid of s.guidelines) {
    const g = content.coalition.guidelines.find((x) => x.id === gid);
    if (!g) continue;
    const align = clamp(
      Object.entries(g.axes).reduce((a, [ax, w]) => a + (w * (p.ideology[ax] ?? 0)) / 100, 0),
      -1.5,
      1.5,
    );
    gl += 0.35 * align;
    if (align < -0.6) objection -= 0.5;
  }
  add('קווי יסוד', gl);
  if (objection) add('התנגדות עקרונית לקו יסוד', objection);
  const dist =
    Object.keys(p.ideology).reduce(
      (a, k) => a + Math.abs((p.ideology[k] ?? 0) - (f.ideology[k] ?? 0)),
      0,
    ) /
    (Object.keys(p.ideology).length * 100);
  add('קרבה אידיאולוגית לראש הממשלה המיועד', 1.0 * (0.7 - dist * 2));
  let riv = 0;
  for (const o of s.parties) {
    if (o.key === partyKey || s.agreements[o.key] !== 'coalition') continue;
    if (p.rivals.includes(o.key) || o.rivals.includes(p.key))
      riv -= Math.min(1.5, o.seats / 10) * (mode === 'outside' ? 0.5 : 1);
  }
  if (riv) add('יריבים בקואליציה', riv);
  const part = Math.min(
    0.8,
    0.4 *
      s.parties.filter(
        (o) =>
          s.agreements[o.key] === 'coalition' &&
          o.key !== partyKey &&
          (p.partners.includes(o.key) || o.partners.includes(p.key)),
      ).length,
  );
  if (part) add('שותפים טבעיים בקואליציה', part);
  let h = 2166136261 >>> 0;
  for (const c of `${s.seed}:${partyKey}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const noise = (createRng({ seed: h, cursors: {} }).fork('n').next() - 0.5) * 0.3;
  add('גורמים אישיים', noise);
  return { value: breakdown.reduce((a, b) => a + b.delta, 0), breakdown };
}

const needed = (mode: 'coalition' | 'outside'): number => (mode === 'outside' ? -0.2 : 0);
function hintHe(e: Explained<number>): string {
  const worst = [...e.breakdown]
    .filter((b) => b.delta < 0)
    .sort((a, b) => a.delta - b.delta)
    .slice(0, 2)
    .map((b) => b.label);
  return worst.length ? `חסר: ${worst.join(', ')}` : 'ההצעה קרובה לסף';
}

function metrics(s: CoalitionState, kind: 'majority' | 'minority' | 'unity'): CoalitionMetrics {
  const inC = s.parties.filter(
    (p) => s.agreements[p.key] === 'coalition' || s.agreements[p.key] === 'outside',
  );
  const satisfaction: Record<string, number> = {};
  const exitRisk: Record<string, number> = {};
  for (const p of inC) {
    const sc = scoreOffer(
      s,
      p.key,
      s.agreements[p.key] === 'outside' ? 'outside' : 'coalition',
    ).value;
    satisfaction[p.key] = Math.round(clamp(50 + 50 * sc, 0, 100));
    exitRisk[p.key] = Math.round(clamp(50 - 50 * sc, 0, 100));
  }
  const cs = s.parties.filter((p) => s.agreements[p.key] === 'coalition');
  let disputes = 0;
  for (let i = 0; i < cs.length; i++)
    for (let j = i + 1; j < cs.length; j++)
      if (cs[i]!.rivals.includes(cs[j]!.key) || cs[j]!.rivals.includes(cs[i]!.key)) disputes++;
  const total = coalitionSeats(s) + (kind === 'minority' ? outsideSeats(s) : 0);
  const margin = total - 60;
  const avgExit =
    Object.values(exitRisk).reduce((a, b) => a + b, 0) / Math.max(1, Object.keys(exitRisk).length);
  const fallRisk = Math.round(
    clamp(10 + avgExit * 0.5 + disputes * 4 - margin * 1.2 + (kind === 'minority' ? 18 : 0), 2, 95),
  );
  const publicTrust = Math.round(
    clamp(
      50 +
        (kind === 'unity' ? 6 : 0) -
        disputes * 2 +
        (margin >= 8 ? 2 : 0) -
        (kind === 'minority' ? 5 : 0),
      0,
      100,
    ),
  );
  return { satisfaction, exitRisk, disputes, margin, fallRisk, publicTrust };
}

export interface CoalitionResult {
  state: CoalitionState;
  errors: EngineError[];
}

export function coalitionStep(prev: CoalitionState, cmd: CoalitionCommand): CoalitionResult {
  const err = (code: string, reasonHe: string): CoalitionResult => ({
    state: prev,
    errors: [{ code, reasonHe }],
  });
  if (prev.status !== 'negotiating') return err('closed', 'המשא ומתן הסתיים');
  const s: CoalitionState = structuredClone(prev);
  switch (cmd.type) {
    case 'ASSIGN': {
      if (!(cmd.portfolioId in s.portfolios)) return err('bad_portfolio', 'תיק לא קיים');
      if (cmd.partyKey && !s.parties.some((p) => p.key === cmd.partyKey))
        return err('bad_party', 'מפלגה לא קיימת');
      s.portfolios[cmd.portfolioId] = cmd.partyKey;
      return { state: s, errors: [] };
    }
    case 'BUDGET': {
      if (!s.parties.some((p) => p.key === cmd.partyKey)) return err('bad_party', 'מפלגה לא קיימת');
      const amount = Math.round(cmd.amount);
      if (amount < 0) return err('bad_amount', 'סכום לא חוקי');
      const others = Object.entries(s.budget)
        .filter(([k]) => k !== cmd.partyKey)
        .reduce((a, [, v]) => a + v, 0);
      if (others + amount > BUDGET_POOL)
        return err('budget_pool', `מאגר התקציב מוגבל ל-${BUDGET_POOL} יחידות`);
      s.budget[cmd.partyKey] = amount;
      return { state: s, errors: [] };
    }
    case 'GUIDELINE': {
      if (!content.coalition.guidelines.some((g) => g.id === cmd.guidelineId))
        return err('bad_guideline', 'קו יסוד לא קיים');
      s.guidelines = s.guidelines.filter((g) => g !== cmd.guidelineId);
      if (cmd.on) s.guidelines.push(cmd.guidelineId);
      s.guidelines.sort();
      return { state: s, errors: [] };
    }
    case 'NEGOTIATE': {
      if (cmd.partyKey === s.formateur) return err('self', 'מפלגת ראש הממשלה כבר בקואליציה');
      if (!s.parties.some((p) => p.key === cmd.partyKey)) return err('bad_party', 'מפלגה לא קיימת');
      if (s.agreements[cmd.partyKey] === 'coalition' || s.agreements[cmd.partyKey] === 'outside')
        return err('already', 'כבר נחתם הסכם עם המפלגה');
      if (s.round >= s.maxRounds) {
        s.status = 'failed';
        return { state: s, errors: [] };
      }
      s.round += 1;
      const sc = scoreOffer(s, cmd.partyKey, cmd.mode);
      const ok = sc.value >= needed(cmd.mode);
      s.agreements[cmd.partyKey] = ok ? cmd.mode : 'refused';
      s.log.push({
        round: s.round,
        partyKey: cmd.partyKey,
        result: ok ? cmd.mode : 'refused',
        textHe: ok ? 'נחתם הסכם' : hintHe(sc),
      });
      if (s.round >= s.maxRounds && coalitionSeats(s) + outsideSeats(s) < MAJORITY)
        s.status = 'failed';
      return { state: s, errors: [] };
    }
    case 'BREAK': {
      if (cmd.partyKey === s.formateur) return err('self', 'אי אפשר לפרק את מפלגת ראש הממשלה');
      s.agreements[cmd.partyKey] = 'none';
      s.log.push({
        round: s.round,
        partyKey: cmd.partyKey,
        result: 'withdrew',
        textHe: 'השותפות פורקה',
      });
      return { state: s, errors: [] };
    }
    case 'PASS_MANDATE':
      s.status = 'failed';
      return { state: s, errors: [] };
    case 'FINALIZE': {
      // Signed partners re-check the final terms; those no longer satisfied withdraw (deterministic order, repeat until stable).
      for (let i = 0; i < s.parties.length; i++) {
        let changed = false;
        for (const p of [...s.parties].sort((a, b) => (a.key < b.key ? -1 : 1))) {
          const a = s.agreements[p.key];
          if (a !== 'coalition' && a !== 'outside') continue;
          if (p.key === s.formateur) continue;
          const sc = scoreOffer(s, p.key, a);
          if (sc.value < needed(a) - 0.25) {
            s.agreements[p.key] = 'refused';
            s.log.push({
              round: s.round,
              partyKey: p.key,
              result: 'withdrew',
              textHe: `פרשה לפני ההשבעה. ${hintHe(sc)}`,
            });
            changed = true;
          }
        }
        if (!changed) break;
      }
      const cs = coalitionSeats(s);
      const os = outsideSeats(s);
      let kind: 'majority' | 'minority' | 'unity';
      if (cs >= MAJORITY) {
        const blocs = new Set(
          s.parties
            .filter((p) => s.agreements[p.key] === 'coalition' && p.bloc !== 'arab')
            .map((p) => p.bloc),
        );
        kind = blocs.size >= 2 ? 'unity' : 'majority';
      } else if (cs + os >= MAJORITY) kind = 'minority';
      else {
        s.log.push({
          round: s.round,
          partyKey: s.formateur,
          result: 'refused',
          textHe: `אין רוב: ${cs} מושבים בקואליציה, ${os} בתמיכה מבחוץ`,
        });
        return {
          state: s,
          errors: [
            {
              code: 'no_majority',
              reasonHe: `אין רוב לממשלה (${cs + os} מתוך ${MAJORITY} הנדרשים)`,
            },
          ],
        };
      }
      s.status = 'formed';
      s.outcome = { kind, coalitionSeats: cs, outsideSeats: os, metrics: metrics(s, kind) };
      return { state: s, errors: [] };
    }
  }
}
