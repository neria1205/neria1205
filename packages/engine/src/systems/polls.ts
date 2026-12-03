import { allocateSeats } from '../election/allocateSeats';
import { newId } from '../core/ids';
import type { Stream } from '../core/rng';
import { lawAt } from '../rules/electionLaw';
import { BALANCE } from '../rules/balance';
import { surplusPairs, trueVotes } from './electorate';
import type { GameState, Id, Poll } from '../core/types';

export function seatsFromShares(s: GameState, shares: Record<Id, number>): Record<Id, number> {
  const votes: Record<Id, number> = {};
  for (const id of Object.keys(shares)) votes[id] = Math.round((shares[id] ?? 0) * 1_000_000);
  return allocateSeats({ votes, agreements: surplusPairs(s), law: lawAt(s.clock.dateISO) }).seats;
}

export function makePoll(s: GameState, pollsterIdx: number, rng: Stream, ids: Stream): Poll {
  const pollster = s.pollsters[pollsterIdx % s.pollsters.length];
  if (!pollster) throw new Error('no pollster');
  const tv = trueVotes(s);
  const total = Object.values(tv).reduce((a, b) => a + b, 0);
  const n = rng.int(BALANCE.polls.sampleMin, BALANCE.polls.sampleMax);
  const raw: Record<Id, number> = {};
  let sum = 0;
  for (const id of Object.keys(tv)) {
    const p = (tv[id] ?? 0) / total;
    const noisy = Math.max(
      0.001,
      p + (pollster.houseEffect[id] ?? 0) / 100 + rng.normal(0, Math.sqrt((p * (1 - p)) / n)),
    );
    raw[id] = noisy;
    sum += noisy;
  }
  const results: Record<Id, number> = {};
  for (const id of Object.keys(raw)) results[id] = (raw[id] as number) / sum;
  return {
    id: newId('pol', ids),
    week: s.clock.week,
    pollster: pollster.name,
    sampleSize: n,
    results,
    seats: seatsFromShares(s, results),
    houseEffect: pollster.houseEffect,
  };
}

export function pollsDue(s: GameState, rng: Stream): number {
  const w = s.clock.week;
  const toElection = s.clock.electionWeek - w;
  if (toElection < 0) return 0;
  if (toElection <= BALANCE.polls.monthlyUntilWeeks)
    return rng.int(BALANCE.polls.campaignPerWeekMin, BALANCE.polls.campaignPerWeekMax);
  return w % 4 === 0 ? 1 : 0;
}
