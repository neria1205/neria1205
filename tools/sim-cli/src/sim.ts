import { writeFileSync } from 'node:fs';
import { createGame, defaultConfig } from '@ipg/engine';
import { getPack, type ScenarioId } from '@ipg/content';
import { BOTS, runBot, type BotName } from './bots';

const args = process.argv.slice(2);
const arg = (n: string, d: string): string => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 ? (args[i + 1] ?? d) : d;
};
const seeds = Number(arg('seeds', '20'));
const scenario = arg('scenario', 'fictional') as ScenarioId;
const pack = getPack(scenario);
const botsArg = arg('bots', arg('bot', 'all'));
const out = arg('out', '');
const verbose = args.includes('--verbose');
const bots: BotName[] = botsArg === 'all' ? BOTS : [botsArg as BotName];

const rows: string[] = [];
const header =
  '| בוט | seeds | מקום ריאלי בפריימריז | חציון סטיית מנדטים | בחירות מוקדמות | קריסות/NaN | זמן ממוצע (ms) | פעולה שולטת (% TU) |';
rows.push(header, '|---|---|---|---|---|---|---|---|');
const t0 = Date.now();
for (const bot of bots) {
  let realistic = 0,
    early = 0,
    crashes = 0,
    ms = 0;
  const devs: number[] = [];
  const actTotals: Record<string, number> = {};
  let tuTotal = 0;
  for (let seed = 1; seed <= seeds; seed++) {
    try {
      const t = Date.now();
      const s = createGame(defaultConfig(seed, { scenario }));
      const r = runBot(s, bot, seed);
      ms += Date.now() - t;
      const json = JSON.stringify(r.state);
      if (json.includes('null,') && /NaN/.test(json)) crashes++;
      if (!r.state.done) crashes++;
      if (r.realistic) realistic++;
      if (r.state.clock.electionAnnounced) early++;
      const k = r.state.elections['knesset'];
      if (k)
        for (const p of pack.parties) {
          const id = Object.values(r.state.parties).find((x) => x.key === p.key)!.id;
          devs.push(Math.abs((k.seats[id] ?? 0) - p.seatTarget));
        }
      for (const [a, n] of Object.entries(r.actions)) actTotals[a] = (actTotals[a] ?? 0) + n;
      tuTotal += r.tuSpent;
      if (verbose)
        console.log(
          bot,
          seed,
          'week',
          r.state.clock.week,
          'slot',
          r.slot,
          'actions',
          JSON.stringify(r.actions),
        );
    } catch (e) {
      crashes++;
      if (verbose) console.error(e);
    }
  }
  devs.sort((a, b) => a - b);
  const med = devs.length ? devs[Math.floor(devs.length / 2)] : NaN;
  const dom = Object.entries(actTotals).sort((a, b) => b[1] - a[1])[0];
  rows.push(
    `| ${bot} | ${seeds} | ${((realistic / seeds) * 100).toFixed(0)}% | ${med} | ${((early / seeds) * 100).toFixed(0)}% | ${crashes} | ${(ms / seeds).toFixed(0)} | ${dom ? dom[0] : '-'} (${tuTotal ? ((dom![1] / Object.values(actTotals).reduce((a, b) => a + b, 0)) * 100).toFixed(0) : 0}% מהפעולות) |`,
  );
}
const text = rows.join('\n');
console.log(text);
console.log(`total ${(Date.now() - t0) / 1000}s`);
if (out) writeFileSync(out, `# BALANCE\n\nנוצר על ידי \`pnpm sim\`.\n\n${text}\n`);
