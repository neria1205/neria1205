import { BALANCE } from '../rules/balance';
import type { GameState, Id, Memory, Relation } from '../core/types';

export const relKey = (from: Id, to: Id): string => `${from}>${to}`;
export const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function blankRel(from: Id, to: Id): Relation {
  return {
    from,
    to,
    trust: 0,
    respect: 0,
    affinity: 0,
    fear: 0,
    rivalry: 0,
    dependence: 0,
    information: 0,
  };
}
export function getRel(s: GameState, from: Id, to: Id): Relation {
  return s.relations[relKey(from, to)] ?? blankRel(from, to);
}
export function ensureRel(s: GameState, from: Id, to: Id): Relation {
  const k = relKey(from, to);
  let r = s.relations[k];
  if (!r) {
    r = blankRel(from, to);
    s.relations[k] = r;
  }
  return r;
}

export function memoryWeight(m: Memory, now: number): number {
  return m.weight * Math.pow(0.5, (now - m.week) / m.halfLifeWeeks);
}

export function memoryScore(s: GameState, holder: Id, about: Id): number {
  let sum = 0;
  for (const m of Object.values(s.memories)) {
    if (m.holderId === holder && m.aboutId === about) sum += memoryWeight(m, s.clock.week);
  }
  return clamp(sum, -100, 100);
}

export function relScore(s: GameState, from: Id, to: Id): number {
  const r = getRel(s, from, to);
  const w = BALANCE.relation;
  return (
    w.trust * r.trust +
    w.affinity * r.affinity +
    w.respect * r.respect +
    w.memory * memoryScore(s, from, to) +
    w.rivalry * r.rivalry +
    w.fear * r.fear
  );
}

export function relBreakdown(
  s: GameState,
  from: Id,
  to: Id,
): Array<{ label: string; delta: number }> {
  const r = getRel(s, from, to);
  const w = BALANCE.relation;
  return [
    { label: 'אמון', delta: w.trust * r.trust },
    { label: 'חיבה', delta: w.affinity * r.affinity },
    { label: 'כבוד', delta: w.respect * r.respect },
    { label: 'זיכרונות', delta: w.memory * memoryScore(s, from, to) },
    { label: 'יריבות', delta: w.rivalry * r.rivalry },
    { label: 'פחד', delta: w.fear * r.fear },
  ].filter((x) => Math.abs(x.delta) >= 0.5);
}

/** Archive memories whose current weight fell below the threshold. */
export function relationsDecay(s: GameState): void {
  const now = s.clock.week;
  for (const [id, m] of Object.entries(s.memories)) {
    if (Math.abs(memoryWeight(m, now)) < BALANCE.relation.archiveBelow) delete s.memories[id];
  }
  for (const f of Object.values(s.favors))
    if (!f.redeemed && f.expiresWeek < now) f.redeemed = true;
}

export type MemoryIndex = Map<string, Memory[]>;
export function memoryIndex(s: GameState): MemoryIndex {
  const idx: MemoryIndex = new Map();
  for (const m of Object.values(s.memories)) {
    const k = relKey(m.holderId, m.aboutId);
    const arr = idx.get(k);
    if (arr) arr.push(m);
    else idx.set(k, [m]);
  }
  return idx;
}
export function relScoreIdx(s: GameState, idx: MemoryIndex, from: Id, to: Id): number {
  const r = getRel(s, from, to);
  const w = BALANCE.relation;
  let M = 0;
  for (const m of idx.get(relKey(from, to)) ?? []) M += memoryWeight(m, s.clock.week);
  M = clamp(M, -100, 100);
  return (
    w.trust * r.trust +
    w.affinity * r.affinity +
    w.respect * r.respect +
    w.memory * M +
    w.rivalry * r.rivalry +
    w.fear * r.fear
  );
}
