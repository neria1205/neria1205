// npm run balance -- [--seeds 6] [--years 12]: many seeded sims, summary of the quantities docs/BALANCE.md tunes.
import { runSim } from '../src/engine/sim'
const arg = (k: string, d: number) => { const i = process.argv.indexOf('--' + k); return i > 0 ? Number(process.argv[i + 1]) : d }
const seeds = arg('seeds', 6), years = arg('years', 12)
const rows: Record<string, number>[] = []
for (let sd = 1; sd <= seeds; sd++) {
  const r = runSim({ years, seed: sd }); const f = r.final; const e = f.economy
  rows.push({ seed: sd, govs: r.governments.length, elections: r.elections.length, early: r.earlyElections, maxPoll: Math.max(...f.parties.map(p => p.popularity)), parties: f.parties.filter(p => p.seats > 0).length,
    gdp: e.gdpGrowth, infl: e.inflation, unemp: e.unemployment, debt: e.debt, credit: e.creditScore, econ: f.indicators.economyCondition, sec: f.indicators.securityCondition, stab: f.indicators.coalitionStability, trust: f.indicators.publicTrust, violations: r.violations.length })
  console.log(Object.entries(rows[rows.length - 1]).map(([k, v]) => `${k} ${typeof v === 'number' ? Math.round(v * 10) / 10 : v}`).join('  '))
}
const avg = (k: string) => rows.reduce((a, r) => a + r[k], 0) / rows.length
console.log('\nMEAN  ' + ['govs', 'elections', 'early', 'maxPoll', 'parties', 'gdp', 'infl', 'unemp', 'debt', 'credit', 'econ', 'sec', 'stab', 'trust'].map(k => `${k} ${avg(k).toFixed(1)}`).join('  '))
const warn: string[] = []
if (avg('early') / years > 0.5) warn.push('too many early elections per year')
if (rows.some(r => r.maxPoll > 40)) warn.push('a party above 40% in polls')
if (rows.some(r => r.infl > 15 || r.unemp > 15 || r.gdp < -5)) warn.push('economy out of plausible range')
if (rows.some(r => r.violations)) warn.push('invariant violations')
console.log(warn.length ? 'WARN: ' + warn.join('; ') : 'balance sanity bands OK')
process.exit(warn.length ? 1 : 0)
