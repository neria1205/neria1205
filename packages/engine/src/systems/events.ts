import { content, getPack, type EventTemplate, type FnCall } from '@ipg/content';
import { BALANCE } from '../rules/balance';
import { emit, type Ctx, type Effect } from '../core/ctx';
import { applyEffects } from '../core/effects';
import { newId } from '../core/ids';
import type { Character, GameState, Id, PendingDecision } from '../core/types';
import { getRel } from './relations';

type Bindings = Record<string, Id>;
const pl = (s: GameState): Character => s.characters[s.playerId] as Character;
const party = (s: GameState) => (pl(s).partyId ? s.parties[pl(s).partyId as Id] : undefined);

export function characterByName(s: GameState, key: string): Id | undefined {
  const k = getPack(s.meta.scenarioId).characters.find((c) => c.key === key);
  return k ? Object.values(s.characters).find((c) => c.name === k.name)?.id : undefined;
}

/** Real public figures never take part in invented events: swap in a generated senior MK of the same party. */
function evalBind(s: GameState, call: FnCall, rng: () => number): Id | undefined {
  const id = evalBindRaw(s, call, rng);
  const c = id ? s.characters[id] : undefined;
  if (!c?.real) return id;
  const stand = Object.values(s.characters)
    .filter(
      (x) =>
        x.partyId === c.partyId && !x.real && x.active && x.positions.some((p) => p.kind === 'mk'),
    )
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  return stand.length ? stand[Math.floor(rng() * stand.length)]?.id : undefined;
}

function evalBindRaw(s: GameState, call: FnCall, rng: () => number): Id | undefined {
  const p = pl(s);
  const pt = party(s);
  const a = call.args as Record<string, unknown>;
  switch (call.fn) {
    case 'branchChairOf':
      return Object.values(s.characters).find(
        (c) =>
          c.partyId === p.partyId &&
          c.positions.some(
            (x) => x.kind === 'branch_chair' && x.toWeek === undefined && x.branchCity === p.city,
          ),
      )?.id;
    case 'playerLeader':
      return pt?.leaderId;
    case 'campLeaderForPlayer': {
      const camps = (pt?.campIds ?? [])
        .map((id) => s.camps[id])
        .filter((c) => c && c.id !== p.campId);
      return camps.length ? camps[Math.floor(rng() * camps.length)]?.leaderId : undefined;
    }
    case 'randomMkOfPlayerParty': {
      const mks = Object.values(s.characters).filter(
        (c) =>
          c.partyId === p.partyId &&
          c.active &&
          c.id !== pt?.leaderId &&
          c.positions.some((x) => x.kind === 'mk'),
      );
      mks.sort((x, y) => (x.id < y.id ? -1 : 1));
      return mks.length ? mks[Math.floor(rng() * mks.length)]?.id : undefined;
    }
    case 'character':
      return characterByName(s, String(a['key']));
    default:
      return undefined;
  }
}

function evalCond(s: GameState, call: FnCall, b: Bindings): boolean {
  const p = pl(s);
  const a = call.args as Record<string, unknown>;
  const num = (k: string): number => Number(a[k]);
  switch (call.fn) {
    case 'always':
      return true;
    case 'hasBind':
      return b[String(a['name'])] !== undefined;
    case 'playerHasPosition':
      return p.positions.some((x) => x.kind === a['kind'] && x.toWeek === undefined);
    case 'playerInParty':
      return !!p.partyId;
    case 'playerInPartyType':
      return !!p.partyId && s.parties[p.partyId]?.type === a['type'];
    case 'playerNoCamp':
      return !p.campId;
    case 'relationBelow': {
      const to = b[String(a['to'])];
      if (!to) return false;
      const r = getRel(s, to, p.id);
      return (r[String(a['field']) as 'affinity'] ?? 0) < num('value');
    }
    case 'weekBetween':
      return s.clock.week >= num('from_') && s.clock.week <= num('to');
    case 'partyCohesionBelow':
      return (party(s)?.cohesion ?? 100) < num('value');
    case 'hasQuoteCommitment':
      return Object.values(s.quotes).some(
        (q) => q.speakerId === p.id && q.commitment >= num('min'),
      );
    case 'recognitionAbove':
      return Math.max(...Object.values(p.publicImage.recognition)) > num('value');
    case 'energyBelow':
      return p.resources.energy < num('value');
    case 'playerHasFundraised':
      return s.candidacies.some((c) => c.characterId === p.id);
    case 'notElectionAnnounced':
      return !s.clock.electionAnnounced;
    case 'flagSet':
      return s.flags[String(a['key'])] === true;
    default:
      return false;
  }
}

function toEffects(s: GameState, ctx: Ctx, fx: FnCall[], b: Bindings): Effect[] {
  const p = pl(s);
  const out: Effect[] = [];
  const ref = (v: unknown): Id =>
    typeof v === 'string' && v.startsWith('$') ? (b[v] as Id) : String(v);
  for (const f of fx) {
    const a = f.args as Record<string, unknown>;
    switch (f.fn) {
      case 'adjustPC':
        out.push({ k: 'res', who: p.id, field: 'politicalCapital', delta: Number(a['delta']) });
        break;
      case 'adjustMoney':
        out.push({ k: 'res', who: p.id, field: 'money', delta: Number(a['delta']) });
        break;
      case 'adjustFunds':
        out.push({ k: 'res', who: p.id, field: 'campaignFunds', delta: Number(a['delta']) });
        break;
      case 'adjustRecruited':
        out.push({ k: 'res', who: p.id, field: 'recruitedMembers', delta: Number(a['delta']) });
        break;
      case 'recognition':
        out.push({ k: 'recog', who: p.id, seg: 'all', delta: Number(a['delta']) });
        break;
      case 'favorability':
        out.push({ k: 'fav', who: p.id, seg: 'all', delta: Number(a['delta']) });
        break;
      case 'addMemory':
        out.push({
          k: 'memory',
          holder: ref(a['holder']),
          about: p.id,
          kind: a['kind'] as 'helped',
          weight: Number(a['weight']),
          victim: ref(a['holder']),
        });
        break;
      case 'relDelta':
        out.push({
          k: 'rel',
          from: ref(a['to']),
          to: p.id,
          field: a['field'] as 'trust',
          delta: Number(a['delta']),
        });
        break;
      case 'partyStat':
        if (p.partyId)
          out.push({
            k: 'partyStat',
            partyId: p.partyId,
            field: a['field'] as 'cohesion',
            delta: Number(a['delta']),
          });
        break;
      case 'moodShift':
        out.push({
          k: 'mood',
          seg: 'all',
          field: a['field'] as 'securityAnxiety',
          delta: Number(a['delta']),
        });
        break;
      case 'setEmployment':
        out.push({ k: 'employment', who: p.id, value: a['value'] as 'full' });
        break;
      case 'scandal':
        out.push({ k: 'scandal', who: ref(a['who']), value: Number(a['value']) });
        break;
      case 'retireMk':
        out.push({ k: 'retire', who: ref(a['who']) });
        break;
      case 'joinCamp': {
        const leader = s.characters[ref(a['leader'])];
        if (leader?.campId) {
          if (p.campId) out.push({ k: 'flag', key: 'switchedCamp', value: true });
          out.push({ k: 'camp', who: p.id, campId: leader.campId });
        }
        break;
      }
      case 'addQuote': {
        const id = newId('quo', ctx.ids);
        s.quotes[id] = {
          id,
          speakerId: p.id,
          week: s.clock.week,
          topic: 'security',
          stance: p.ideology.security,
          text: 'ציטוט בעייתי',
          audience: 'national',
          commitment: 1,
        };
        break;
      }
      case 'addPromise': {
        const id = newId('prm', ctx.ids);
        const to = a['to'] ? ref(a['to']) : undefined;
        s.promises[id] = {
          id,
          promiserId: p.id,
          ...(to ? { promiseeId: to } : {}),
          text: String(a['text']),
          kind: a['kind'] as 'endorse',
          dueWeek: s.clock.week + 30,
          status: 'open',
          ...(to ? { targetId: to } : {}),
        };
        break;
      }
      case 'burnoutWeek':
        out.push({ k: 'flag', key: 'burnout', value: true });
        break;
      case 'earlyElection': {
        s.clock.electionAnnounced = true;
        s.clock.electionWeek = s.clock.week + BALANCE.earlyElectionLeadWeeks;
        for (const pid of Object.keys(s.clock.primariesWeek)) {
          const pw = s.clock.primariesWeek[pid] as number;
          if (!s.flags['primariesDone'] && pw > s.clock.electionWeek - 5)
            s.clock.primariesWeek[pid] = Math.max(s.clock.week + 7, s.clock.electionWeek - 6);
        }
        break;
      }
      default:
        break;
    }
  }
  return out;
}

export function getTemplate(id: string): EventTemplate | undefined {
  return content.events.find((e) => e.id === id);
}

function weightOf(s: GameState, t: EventTemplate): number {
  let w = t.weight;
  const boost = s.flags[`boost:${t.id}`];
  if (typeof boost === 'string') {
    const [until, factor] = boost.split(':').map(Number);
    if ((until ?? 0) >= s.clock.week) w *= factor ?? 1;
  }
  if (t.id === 'burnout') w *= 3 + Math.max(0, 25 - pl(s).resources.energy) / 5;
  if (t.id === 'war_round') w *= 1 + (s.segments.secular_center.mood.securityAnxiety - 50) / 100;
  return Math.max(0.01, w);
}

function bindFor(s: GameState, t: EventTemplate, rng: () => number): Bindings | undefined {
  const b: Bindings = {};
  for (const [k, call] of Object.entries(t.bind ?? {})) {
    const id = evalBind(s, call, rng);
    if (id) b[k] = id;
  }
  return b;
}

export function eventsTick(ctx: Ctx): void {
  const s = ctx.s;
  const rng = ctx.rng.fork('events');
  // Poisson(0.6) by inversion.
  let n = 0;
  const L = Math.exp(-BALANCE.events.poissonMean);
  let prod = rng.next();
  while (prod > L && n < 4) {
    n++;
    prod *= rng.next();
  }
  const cand = content.events.filter((t) => {
    if (t.id === 'early_elections') return false;
    const last = s.eventCooldowns[t.id];
    if (last !== undefined && s.clock.week - last < t.cooldownWeeks) return false;
    const b = bindFor(s, t, () => 0);
    return !!b && t.conditions.every((c) => evalCond(s, c, b));
  });
  let blocking = Object.keys(s.pendingDecisions).length > 0;
  const chosen: EventTemplate[] = [];
  const early = getTemplate('early_elections');
  if (
    early &&
    early.conditions.every((c) => evalCond(s, c, {})) &&
    ctx.rng.fork('dissolution').next() < BALANCE.earlyElectionHazard
  )
    chosen.push(early);
  const pool = [...cand];
  while (chosen.length < n && pool.length) {
    const t = rng.weighted(pool.map((x) => ({ item: x, weight: weightOf(s, x) })));
    pool.splice(pool.indexOf(t), 1);
    if (t.blocking && blocking) continue;
    if (t.blocking) blocking = true;
    chosen.push(t);
  }
  // Forced structural events: persistent low-cohesion events.
  for (const t of chosen) {
    const b = bindFor(s, t, rng.next) ?? {};
    s.eventCooldowns[t.id] = s.clock.week;
    const ev = emit(
      ctx,
      `event:${t.id}`,
      [s.playerId, ...Object.values(b)],
      { templateId: t.id, bindings: b },
      'public',
    );
    if (t.blocking) {
      const id = newId('dec', ctx.ids);
      const pd: PendingDecision = { id, templateId: t.id, week: s.clock.week, bindings: b };
      s.pendingDecisions[id] = pd;
    } else {
      applyEffects(ctx, toEffects(s, ctx, t.options[0]?.effects ?? [], b), ev.id);
    }
  }
}

export function renderBody(
  s: GameState,
  templateId: string,
  b: Bindings,
): { title: string; body: string } {
  const t = getTemplate(templateId);
  if (!t) return { title: '', body: '' };
  const fill = (x: string): string =>
    x.replace(/\{(\$[a-zA-Z]+)\}/g, (_m, k: string) => s.characters[b[k] ?? '']?.name ?? '...');
  return { title: fill(t.title), body: fill(t.body) };
}

export function optionChance(
  s: GameState,
  opt: EventTemplate['options'][number],
): number | undefined {
  if (!opt.chance) return undefined;
  const c = pl(s);
  const sk = (c.skills[opt.chance.skill as 'rhetoric'] ?? 50) - 50;
  return Math.max(0.05, Math.min(0.95, opt.chance.base + (opt.chance.w * sk) / 50));
}

export function resolveDecision(ctx: Ctx, decisionId: Id, optionId: string): boolean {
  const s = ctx.s;
  const pd = s.pendingDecisions[decisionId];
  if (!pd) {
    ctx.errors.push({ code: 'no_decision', reasonHe: 'ההחלטה לא קיימת' });
    return false;
  }
  const t = getTemplate(pd.templateId);
  const opt = t?.options.find((o) => o.id === optionId);
  if (!t || !opt) {
    ctx.errors.push({ code: 'bad_option', reasonHe: 'אפשרות לא חוקית' });
    return false;
  }
  const p = pl(s);
  const cost = opt.cost ?? {};
  if (
    (cost['politicalCapital'] ?? 0) > p.resources.politicalCapital ||
    (cost['energy'] ?? 0) > p.resources.energy
  ) {
    ctx.errors.push({ code: 'cannot_afford', reasonHe: 'אין לך מספיק משאבים לאפשרות הזו' });
    return false;
  }
  const fx: Effect[] = [];
  if (cost['politicalCapital'])
    fx.push({
      k: 'res',
      who: p.id,
      field: 'politicalCapital',
      delta: -(cost['politicalCapital'] as number),
    });
  if (cost['energy'])
    fx.push({ k: 'res', who: p.id, field: 'energy', delta: -(cost['energy'] as number) });
  let success: boolean | undefined;
  let list = opt.effects ?? [];
  const chance = optionChance(s, opt);
  if (chance !== undefined) {
    success = ctx.rng.fork('decisions').next() < chance;
    list = success ? (opt.onSuccess ?? []) : (opt.onFailure ?? []);
  }
  fx.push(...toEffects(s, ctx, list, pd.bindings));
  const ev = emit(
    ctx,
    'decision_resolved',
    [s.playerId],
    { templateId: pd.templateId, optionId, success },
    'player',
  );
  applyEffects(ctx, fx, ev.id);
  delete s.pendingDecisions[decisionId];
  if (pd.templateId === 'journalist_old_quote' && success === false)
    s.flags[`boost:${pd.templateId}`] = `${s.clock.week + 8}:2`;
  return true;
}
