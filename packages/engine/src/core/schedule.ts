import { BALANCE } from '../rules/balance';
import { weekToDateISO } from './clock';
import { emit, type Ctx } from './ctx';
import { applyEffects } from './effects';
import { newId } from './ids';
import { composeNews } from '../systems/news';
import { electorateTick, partyMomentumTick } from '../systems/electorate';
import { eventsTick } from '../systems/events';
import { electionNight, internalElections, runAllPrimaries } from '../systems/election';
import { npcAiTick } from '../systems/npcAi';
import { partyTick } from '../systems/party';
import { makePoll, pollsDue } from '../systems/polls';
import { relationsDecay } from '../systems/relations';
import type { Character, GameState } from './types';

/** Fixed order of END_WEEK systems. */
export const SCHEDULE = [
  'clock.advance',
  'npcAi.tick',
  'relations.decay',
  'party.tick',
  'electorate.tick',
  'campaign.tick',
  'events.tick',
  'polls.tick',
  'election.night',
  'promises.check',
  'news.compose',
  'player.recover',
] as const;

function pl(s: GameState): Character {
  return s.characters[s.playerId] as Character;
}

function clockAdvance(ctx: Ctx): void {
  const s = ctx.s;
  s.clock.week += 1;
  s.clock.dateISO = weekToDateISO(s.meta.startDateISO, s.clock.week);
  if (s.clock.week === BALANCE.centralCommitteeWeek) internalElections(ctx, 'central_committee');
  if (s.clock.week === BALANCE.branchChairWeek) internalElections(ctx, 'branch_chair');
  runAllPrimaries(ctx);
}

function decayImage(ctx: Ctx): void {
  for (const c of Object.values(ctx.s.characters)) {
    for (const k of Object.keys(c.publicImage.recognition) as Array<
      keyof Character['publicImage']['recognition']
    >) {
      c.publicImage.recognition[k] = Math.max(
        0,
        c.publicImage.recognition[k] * (1 - BALANCE.recognitionDecay),
      );
      c.publicImage.favorability[k] *= 1 - BALANCE.favorabilityDecay;
    }
    if (c.scandal) c.scandal *= Math.pow(0.5, 1 / BALANCE.primaries.scandalHalfLife);
  }
}

function campaignTick(ctx: Ctx): void {
  const s = ctx.s;
  const left = s.clock.electionWeek - s.clock.week;
  if (left <= 0 || left > BALANCE.electionCampaignWeeks) return;
  for (const p of Object.values(s.parties)) {
    const budget = Math.min(p.treasury, (p.treasury / Math.max(1, left)) * 0.9);
    p.treasury -= budget;
    let tot = 0;
    const w: Record<string, number> = {};
    for (const seg of Object.values(s.segments)) {
      const sh = Math.max(0.01, Math.min(0.99, (seg.partyLoyalty[p.id] ?? 0) / 2 + 0.05));
      w[seg.id] = sh * (1 - sh) * seg.share;
      tot += w[seg.id] as number;
    }
    for (const seg of Object.values(s.segments))
      seg.spend[p.id] = (seg.spend[p.id] ?? 0) + (budget * (w[seg.id] as number)) / tot;
  }
}

function pollsTick(ctx: Ctx): void {
  const s = ctx.s;
  const rng = ctx.rng.fork('polls');
  const n = s.clock.week === 0 ? 1 : pollsDue(s, rng);
  for (let i = 0; i < n; i++) {
    const idx = rng.int(0, s.pollsters.length - 1);
    const poll = makePoll(s, idx, rng, ctx.ids);
    s.polls.push(poll);
    const lead = Object.values(s.parties).sort(
      (a, b) => (poll.seats[b.id] ?? 0) - (poll.seats[a.id] ?? 0),
    )[0];
    emit(
      ctx,
      'poll_published',
      [],
      { pollId: poll.id, leader: lead?.name ?? '', n: poll.seats[lead?.id ?? ''] ?? 0 },
      i === 0 ? 'public' : 'hidden',
    );
  }
}

function promisesCheck(ctx: Ctx): void {
  const s = ctx.s;
  const p = pl(s);
  for (const pr of Object.values(s.promises)) {
    if (pr.status !== 'open' || pr.dueWeek === undefined || pr.dueWeek > s.clock.week) continue;
    const kept = s.flags[`met:${pr.id}`] === true;
    pr.status = kept ? 'kept' : 'broken';
    const holder = pr.promiseeId;
    const ev = emit(
      ctx,
      kept ? 'promise_kept' : 'promise_broken',
      [p.id, ...(holder ? [holder] : [])],
      { promiseId: pr.id, text: pr.text },
      'public',
    );
    if (holder)
      applyEffects(
        ctx,
        [
          {
            k: 'memory',
            holder,
            about: p.id,
            kind: kept ? 'kept_promise' : 'broke_promise',
            victim: holder,
          },
        ],
        ev.id,
      );
    if (!kept)
      s.flags['boost:journalist_old_quote'] =
        `${s.clock.week + BALANCE.events.boostWeeks}:${BALANCE.events.breakPromiseBoost}`;
  }
}

function playerRecover(ctx: Ctx): void {
  const s = ctx.s;
  const p = pl(s);
  const r = p.resources;
  const E = BALANCE.energy;
  const t = p.traits as string[];
  r.energy = Math.min(
    E.max,
    r.energy + E.weekly + (s.flags['rested'] ? E.rest : 0) + (t.includes('introvert') ? 5 : 0),
  );
  s.flags['rested'] = false;
  const job =
    r.employment === 'full' ? BALANCE.tu.full : r.employment === 'part' ? BALANCE.tu.part : 0;
  const fatigue =
    r.energy < E.low ? BALANCE.tu.fatigueLow : r.energy < E.mid ? BALANCE.tu.fatigueMid : 0;
  const staff = s.flags['staff'] ? BALANCE.tu.staff : 0;
  let tu = BALANCE.tu.base + (t.includes('ambitious') ? 1 : 0) - job - fatigue + staff;
  tu = Math.max(BALANCE.tu.min, Math.min(BALANCE.tu.max, tu));
  if (s.flags['burnout']) {
    tu = Math.max(1, Math.floor(tu / 2));
    s.flags['burnout'] = false;
  }
  r.tu = tu;
  const income = BALANCE.income[r.employment];
  r.money += income - BALANCE.income.livingWeekly;
  // Recruited members attrition (2%/month; 5% if neglected).
  const last = Number(s.flags['lastActivityWeek'] ?? 0);
  const rate =
    s.clock.week - last > BALANCE.neglectWeeks
      ? BALANCE.memberDecayNeglect
      : BALANCE.memberDecayMonthly;
  r.recruitedMembers = Math.max(0, Math.round(r.recruitedMembers * (1 - rate / 4.345)));
  // Activists follow loyalty slowly.
  if (s.clock.week - last > 12 && r.activists > 0 && ctx.rng.fork('activists').chance(0.15))
    r.activists -= 1;
}

export function runEndWeek(ctx: Ctx): void {
  const s = ctx.s;
  clockAdvance(ctx);
  npcAiTick(ctx);
  relationsDecay(s);
  decayImage(ctx);
  partyTick(ctx);
  electorateTick(s);
  const r = ctx.rng.fork('mood');
  partyMomentumTick(s, () => r.normal(0, 1));
  campaignTick(ctx);
  eventsTick(ctx);
  pollsTick(ctx);
  if (s.clock.week >= s.clock.electionWeek && !s.done) electionNight(ctx);
  promisesCheck(ctx);
  composeNews(ctx);
  playerRecover(ctx);
  void newId;
}
