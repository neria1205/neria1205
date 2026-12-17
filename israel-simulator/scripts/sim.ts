// npm run sim -- --years 30 --seed 42 [--log summary|full]
import { weeklySetup } from '../src/engine/weekly'
import { runCareer61Sim, runDirectorSim, runSim, shockExperiment } from '../src/engine/sim'

const arg = (k: string, d: string) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d }
const years = Number(arg('years', '30')), seed = Number(arg('seed', '42')), mode = arg('log', 'summary')
const t0 = Date.now()
const bot = process.argv.includes('--bot')
const roster = arg('roster', 'real') as 'real' | 'fictional' | 'mixed'
const r = runSim({ years, seed, bot, roster })
console.log(`\n=== sim: ${years} years, seed ${seed}, ${r.weeks} weekly ticks, ${((Date.now() - t0) / 1000).toFixed(1)}s ===\n`)
console.log('Governments:')
for (const g of r.governments) console.log(`  ${g.from}  PM ${g.pm}  (${g.coalitionSeats} seats: ${g.parties.join(', ')})`)
console.log('\nElections:')
for (const e of r.elections) console.log(`  ${e.date}  Knesset ${e.knesset}: ` + Object.entries(e.seats).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '))
console.log(`\nMajor events: ${r.majorEvents.length}`)
for (const m of r.majorEvents.slice(0, mode === 'full' ? 999 : 12)) console.log(`  ${m.date}  ${m.text}`)
if (mode === 'full') { console.log('\nLog:'); for (const e of r.final.log) console.log(`  #${e.seq} ${e.date} [${e.source}] ${e.text}`) }
const kinds: Record<string, number> = {}; for (const d of r.aiDecisions) kinds[d.kind] = (kinds[d.kind] ?? 0) + 1
console.log(`\nAI decisions: ${r.aiDecisions.length} (${Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(', ')}); early elections: ${r.earlyElections}`)
for (const d of r.aiDecisions.filter(x => x.kind !== 'strategy').slice(0, mode === 'full' ? 999 : 10)) console.log(`  ${d.date} [${d.kind}] ${d.text}`)
if (r.career) { console.log(`\nCareer bot (${r.career.style}): peak ${r.career.peak}, final ${r.career.final}, PM: ${r.career.becamePM ? 'yes ' + r.career.firstPm : 'no'}`); console.log('  ' + r.career.stages.map(x => `${x.date.slice(0, 7)} ${x.stage}`).join(' → ')) }
const realLeft = r.final.members.filter(m => m.dataSource === 'verified' && m.status === 'active').length
console.log(`\nRoster mode ${roster}: ${realLeft} real (verified) sitting MKs remain, ${r.final.members.filter(m => m.status === 'active').length - realLeft} fictional`)
console.log('\nShock experiment (12 months; identical worlds per seed; coalition poll = 12-month average, final seats/stability):')
const acc: Record<string, number[]> = {}
for (const sd of [seed, seed + 1, seed + 2]) {
  for (const x of shockExperiment(sd)) { console.log(`  seed ${sd} ${x.label.padEnd(30)} avg poll ${x.avgPoll}%  final ${x.coalitionPoll}%  seats ${x.coalitionSeats}  stability ${x.stability}  loyalty ${x.loyalty}  support ${x.publicSupport}  econ ${x.econ}  security ${x.sec}`); (acc[x.label] ??= []).push(x.avgPoll) }
}
const base = acc['בסיס (ללא זעזוע)']; const m = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length
for (const [k, v] of Object.entries(acc)) if (v !== base) console.log(`  → ${k}: coalition poll ${(m(v) - m(base)).toFixed(1)} points vs baseline (mean of 3 seeds)`)
const nt = r.final.nation
if (nt) { console.log(`\nNational systems at end: capital ${nt.capital}, threat ${nt.security.threat}, readiness ${nt.security.readiness}, confidence ${nt.security.confidence}, rally ${nt.security.rally}, blame ${nt.security.blame}; shocks logged ${nt.shocks.length}`) ; for (const k of nt.shocks.slice(0, 6)) console.log(`  ${k.date} [${k.kind}] ${k.text} (coalition poll then ${k.coalitionPoll}%)`) }
const c61 = runCareer61Sim(seed, 36)
console.log(`\nCareer 61 bot (36 months): stage ${c61.stage}, "with you" ${c61.series[0]} → ${c61.series[c61.series.length - 1]}, violations ${c61.violations.length}`)
r.violations.push(...c61.violations)
{ // Phase 61-D: tracks and endings across seeds and openings
  const reached: Record<string, number> = {}; let endings = 0, el61 = 0, la = 0; const grades: string[] = []
  for (const sd of [seed, seed + 1, seed + 2, seed + 3]) for (const op of ['backbench', 'founder', 'activist'] as const) {
    const x = runCareer61Sim(sd, 60, 'normal', op); r.violations.push(...x.violations); el61 += x.elections.elections; la += x.elections.listActs
    for (const t of Object.keys(x.tracks)) reached[t] = (reached[t] ?? 0) + 1
    if (x.ending) { endings++; grades.push(`${op}:${x.ending.grade}`) }
  }
  const wk: string[] = []
  for (const w of ['2026-W51', '2026-W52', '2027-W01']) { const su = weeklySetup(w); const x = runCareer61Sim(su.seed, 40, 'normal', su.opening, w); r.violations.push(...x.violations); wk.push(`${w}: ${x.ending?.score ?? 'לא הסתיים'} (${x.ending?.grade ?? '—'})`) }
  console.log(`Weekly challenge bot (12 months): ${wk.join(' · ')}`)
  console.log(`Career 61-D bots (4 seeds × 3 openings × 60 months): ${el61} elections, ${la} campaign actions, tracks reached ${JSON.stringify(reached)}, endings ${endings}${grades.length ? ' (' + grades.join(', ') + ')' : ''}`)
}
let el = 0, ea = 0, ef = 0, ek = 0
let dq = 0, dc = 0, dm = 0, da = 0, od = 0, oe = 0, ac = 0; const dcats = new Set<string>()
for (const sd of [seed, seed + 1, seed + 2, seed + 3]) { const d = runDirectorSim(sd, 60); el += d.stats.elections; ea += d.stats.elActions; ef += d.stats.elFormed; ek += d.stats.kingmaker; r.violations.push(...d.violations); dq += d.stats.quiet; dc += d.stats.chained; dm += d.stats.moves; da += d.stats.actions; od += d.stats.objDone; oe += d.stats.objExpired; ac += d.stats.achievements; d.stats.cats.forEach(c => dcats.add(c)) }
console.log(`Director bot (4 seeds × 60 months): ${da} actions, ${dm} actor moves, ${dq} quiet months, ${dc} chained events, objectives done ${od} / expired ${oe}, achievements ${ac}, event categories seen: ${[...dcats].join(',')}`)
console.log(`Election cycles (director bot): ${el} elections held, ${ef} governments formed, ${ea} campaign actions, ${ek} without being the largest party`)
console.log(`\nInvariant violations: ${r.violations.length}`)
for (const v of r.violations.slice(0, 20)) console.log('  ✗ ' + v)
process.exit(r.violations.length ? 1 : 0)
