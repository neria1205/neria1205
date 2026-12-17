import { AXES, BALANCE } from '../rules/balance';
import type { Stream } from '../core/rng';
import type { Explained, GameState, Id } from '../core/types';
import { getRel, relScore } from './relations';
import { estimatePlayerWin } from './primaries';

export interface RequestSpec {
  offer?: 'none' | 'mutual' | 'role' | 'donation';
  favorSize?: number;
  hurtsOwnGoal?: boolean;
}
export interface DecisionResult {
  accept: boolean;
  U: Explained<number>;
  reasonHe: string;
}

export function align(s: GameState, a: Id, b: Id): number {
  const ca = s.characters[a];
  const cb = s.characters[b];
  if (!ca || !cb) return 0.5;
  let d = 0;
  for (const x of AXES) d += Math.abs(ca.ideology[x] - cb.ideology[x]);
  return 1 - d / 800;
}

export function decideRequest(
  s: GameState,
  npcId: Id,
  asker: Id,
  spec: RequestSpec,
  rng: Stream | null,
): DecisionResult {
  const npc = s.characters[npcId];
  if (!npc) return { accept: false, U: { value: 0, breakdown: [] }, reasonHe: 'לא עכשיו' };
  const N = BALANCE.npcDecision;
  const w = N.weights[npc.loyaltyStyle] ?? N.weights['transactional']!;
  const rel = relScore(s, npcId, asker);
  const al = align(s, npcId, asker);
  const pw = estimatePlayerWin(s);
  const offerVal =
    spec.offer === 'mutual'
      ? N.offer.mutual
      : spec.offer === 'role'
        ? N.offer.role
        : spec.offer === 'donation'
          ? N.offer.donation
          : 0;
  const asker_ = s.characters[asker];
  const rivalCamp =
    asker_?.campId && npc.campId && asker_.campId !== npc.campId ? N.costRivalCamp : 0;
  const ownGoal = spec.hurtsOwnGoal ? N.costOwnGoal : 0;
  const bd = [
    { label: 'יחסים', delta: w.r * (rel / 100) },
    { label: 'קרבה אידיאולוגית', delta: w.a * al },
    { label: 'סיכוייך להצליח', delta: w.p * pw },
    { label: 'ההצעה שלך', delta: w.o * offerVal },
    { label: 'טובה פתוחה', delta: N.favorWeight * (spec.favorSize ?? 0) },
    { label: 'מחנה יריב', delta: -rivalCamp },
    { label: 'פוגע במטרה שלו', delta: -ownGoal },
    { label: 'יריבות', delta: -N.rivalryWeight * (getRel(s, npcId, asker).rivalry / 100) },
  ];
  const trait = (asker_?.traits as string[] | undefined) ?? [];
  if (trait.includes('opportunist') && npc.loyaltyStyle === 'transactional')
    bd.push({ label: 'אופורטוניסט', delta: 0.1 });
  const eps = rng ? rng.normal(0, N.noise) : 0;
  bd.push({ label: 'רעש', delta: eps });
  const U = bd.reduce((a, b) => a + b.delta, 0);
  const accept = U > N.threshold;
  let reasonHe = 'לא עכשיו';
  if (!accept) {
    const info = getRel(s, asker, npcId).information;
    if (info >= 2) {
      const neg = bd.filter((x) => x.delta < 0).sort((a, b) => a.delta - b.delta)[0];
      const weakest = bd.slice(0, 5).sort((a, b) => a.delta - b.delta)[0];
      const pick = neg ?? weakest;
      reasonHe =
        pick?.label === 'סיכוייך להצליח'
          ? 'הוא לא מאמין שתנצח'
          : pick
            ? `הסיבה המרכזית: ${pick.label}`
            : reasonHe;
    }
  }
  return {
    accept,
    U: { value: U, breakdown: bd.map((x) => ({ ...x, delta: Math.round(x.delta * 100) / 100 })) },
    reasonHe,
  };
}
