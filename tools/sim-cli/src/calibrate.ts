import { writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { content } from '@ipg/content';
import {
  createGame,
  createRng,
  defaultConfig,
  makePoll,
  seatsFromShares,
  trueVotes,
} from '@ipg/engine';

const here = dirname(fileURLToPath(import.meta.url));
const loyaltyPath = resolve(here, '../../../packages/content/src/data/loyalty.json');
const loyalty = JSON.parse(readFileSync(loyaltyPath, 'utf8')) as Record<
  string,
  Record<string, number>
>;

function worldWith(seed: number) {
  const s = createGame(defaultConfig(seed));
  for (const seg of Object.values(s.segments))
    for (const p of content.parties) {
      const id = Object.values(s.parties).find((x) => x.key === p.key)!.id;
      seg.partyLoyalty[id] = loyalty[seg.id]?.[p.key] ?? 0;
    }
  return s;
}

const rounds = Number(process.argv[2] ?? 60);
for (let r = 0; r < rounds; r++) {
  const s = worldWith(1);
  const tv = trueVotes(s);
  const tot = Object.values(tv).reduce((a, b) => a + b, 0);
  let maxErr = 0;
  for (const p of content.parties) {
    const id = Object.values(s.parties).find((x) => x.key === p.key)!.id;
    const share = (tv[id] ?? 0) / tot;
    const seats = share * 120;
    const err = p.seatTarget - seats;
    maxErr = Math.max(maxErr, Math.abs(err));
    const delta = Math.log(p.seatTarget / Math.max(seats, 0.5)) * 0.8;
    for (const seg of Object.keys(loyalty))
      loyalty[seg]![p.key] = Math.max(-1, Math.min(2, (loyalty[seg]![p.key] ?? 0) + delta * 0.6));
  }
  if (maxErr < 0.25) break;
}
writeFileSync(loyaltyPath, JSON.stringify(loyalty, null, 1));

// Report: first poll over 100 seeds, mean seats vs target.
const sums: Record<string, number> = {};
let inRange = 0;
for (let seed = 1; seed <= 100; seed++) {
  const s = worldWith(seed);
  const rng = createRng(s.rng);
  const poll = makePoll(s, seed % 3, rng.fork('polls'), rng.fork('ids'));
  for (const p of Object.values(s.parties))
    sums[p.key] = (sums[p.key] ?? 0) + (poll.seats[p.id] ?? 0);
  void seatsFromShares;
}
console.log('party        target   mean-first-poll');
for (const p of content.parties) {
  const m = (sums[p.key] ?? 0) / 100;
  if (Math.abs(m - p.seatTarget) <= 2) inRange++;
  console.log(
    p.key.padEnd(12),
    String(p.seatTarget).padStart(6),
    m.toFixed(2).padStart(10),
    Math.abs(m - p.seatTarget) <= 2 ? 'ok' : 'OUT',
  );
}
console.log(`${inRange}/${content.parties.length} in range`);
