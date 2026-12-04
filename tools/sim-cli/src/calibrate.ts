import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { content, getPack, type ScenarioId } from '@ipg/content';
import { createGame, createRng, defaultConfig, makePoll, trueVotes } from '@ipg/engine';

const id = (process.argv[2] ?? 'fictional') as ScenarioId;
const rounds = Number(process.argv[3] ?? 80);
const pack = getPack(id);
const here = dirname(fileURLToPath(import.meta.url));
const file = resolve(
  here,
  '../../../packages/content/src/data',
  id === 'fictional' ? 'loyalty.json' : `loyalty_${id}.json`,
);

const loyalty: Record<string, Record<string, number>> = JSON.parse(JSON.stringify(pack.loyalty));
// Seed an empty matrix from core segments and ideological distance (israel2026 only).
if (id === 'israel2026' && Object.keys(loyalty).length === 0) {
  const sc = content.scenarios.israel2026;
  for (const seg of content.segments) {
    loyalty[seg.id] = {};
    for (const p of pack.parties) {
      const sp = sc.parties.find((x) => x.key === p.key)!;
      const dist =
        (['security', 'economy', 'religionState', 'judiciary'] as const).reduce(
          (a, k) => a + Math.abs((seg.ideology[k] ?? 0) - (p.ideology[k] ?? 0)),
          0,
        ) / 4;
      loyalty[seg.id]![p.key] = (sp.coreSegments.includes(seg.id) ? 1.2 : 0) - dist / 100;
    }
  }
}

function worldWith(seed: number) {
  const s = createGame(defaultConfig(seed, { scenario: id }));
  for (const seg of Object.values(s.segments))
    for (const p of pack.parties) {
      const pid = Object.values(s.parties).find((x) => x.key === p.key)!.id;
      seg.partyLoyalty[pid] = loyalty[seg.id]?.[p.key] ?? 0;
    }
  return s;
}

for (let r = 0; r < rounds; r++) {
  const s = worldWith(1);
  const tv = trueVotes(s);
  const tot = Object.values(tv).reduce((a, b) => a + b, 0);
  let maxErr = 0;
  for (const p of pack.parties) {
    const pid = Object.values(s.parties).find((x) => x.key === p.key)!.id;
    const seats = ((tv[pid] ?? 0) / tot) * 120;
    maxErr = Math.max(maxErr, Math.abs(p.seatTarget - seats));
    const delta = Math.log(p.seatTarget / Math.max(seats, 0.5)) * 0.8;
    for (const seg of Object.keys(loyalty))
      loyalty[seg]![p.key] = Math.max(
        -1.5,
        Math.min(2.5, (loyalty[seg]![p.key] ?? 0) + delta * 0.6),
      );
  }
  if (maxErr < 0.25) break;
}
writeFileSync(file, JSON.stringify(loyalty, null, 1));

const sums: Record<string, number> = {};
for (let seed = 1; seed <= 100; seed++) {
  const s = worldWith(seed);
  const rng = createRng(s.rng);
  const poll = makePoll(s, seed % 3, rng.fork('polls'), rng.fork('ids'));
  for (const p of Object.values(s.parties))
    sums[p.key] = (sums[p.key] ?? 0) + (poll.seats[p.id] ?? 0);
}
let inRange = 0;
console.log('party              target   mean-first-poll');
for (const p of pack.parties) {
  const m = (sums[p.key] ?? 0) / 100;
  const ok = Math.abs(m - p.seatTarget) <= 2;
  if (ok) inRange++;
  console.log(
    p.key.padEnd(18),
    String(p.seatTarget).padStart(6),
    m.toFixed(2).padStart(10),
    ok ? 'ok' : 'OUT',
  );
}
console.log(`${inRange}/${pack.parties.length} in range`);
