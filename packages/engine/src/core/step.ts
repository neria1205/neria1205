import { produce } from 'immer';
import { ACTIONS, computeChance, rollTier, type Params } from '../actions';
import { BALANCE } from '../rules/balance';
import { createRng } from './rng';
import { emit, type Ctx, type Effect } from './ctx';
import { applyEffects } from './effects';
import { runEndWeek } from './schedule';
import { resolveDecision } from '../systems/events';
import { newId } from './ids';
import type { ActionId, Character, EngineError, GameEvent, GameState, Id } from './types';

export type Command =
  | { type: 'PLAYER_ACTION'; actionId: ActionId; params: Params }
  | { type: 'END_WEEK' }
  | { type: 'RESOLVE_DECISION'; decisionId: Id; optionId: string }
  | { type: 'ORDER_INTERNAL_POLL' };

export interface StepResult {
  state: GameState;
  events: GameEvent[];
  errors: EngineError[];
}

const STANCE_WORD = (v: number): string =>
  v >= 60
    ? 'תמיכה נחרצת'
    : v >= 20
      ? 'נטייה לכיוון'
      : v > -20
        ? 'עמדת ביניים'
        : v > -60
          ? 'נטייה נגד'
          : 'התנגדות נחרצת';

function playerAction(ctx: Ctx, actionId: ActionId, params: Params): void {
  const s = ctx.s;
  const def = ACTIONS[actionId];
  if (!def) return void ctx.errors.push({ code: 'unknown_action', reasonHe: 'פעולה לא מוכרת' });
  const p = s.characters[s.playerId] as Character;
  const av = def.available(s, params);
  if (!av.ok) return void ctx.errors.push({ code: 'unavailable', reasonHe: av.reasonHe });
  let cost = def.cost(s, params);
  if (
    (p.traits as string[]).includes('introvert') &&
    [
      'branch_activity',
      'interview',
      'recruit_activists',
      'recruit_members',
      'canvass',
      'social_post',
    ].includes(actionId)
  )
    cost = { ...cost, energy: cost.energy + 3 };
  const r = p.resources;
  if (r.tu < cost.tu)
    return void ctx.errors.push({ code: 'no_tu', reasonHe: 'אין מספיק שעות פעולה השבוע' });
  if (r.energy < cost.energy)
    return void ctx.errors.push({ code: 'no_energy', reasonHe: 'אין מספיק אנרגיה' });
  if ((cost.money ?? 0) > r.money)
    return void ctx.errors.push({ code: 'no_money', reasonHe: 'אין מספיק כסף' });
  if ((cost.campaignFunds ?? 0) > r.campaignFunds)
    return void ctx.errors.push({ code: 'no_funds', reasonHe: 'אין מספיק כסף בקופת הקמפיין' });
  if ((cost.politicalCapital ?? 0) > r.politicalCapital)
    return void ctx.errors.push({ code: 'no_pc', reasonHe: 'אין מספיק הון פוליטי' });
  const fx: Effect[] = [
    { k: 'res', who: p.id, field: 'tu', delta: -cost.tu },
    { k: 'res', who: p.id, field: 'energy', delta: -cost.energy },
  ];
  if (cost.money) fx.push({ k: 'res', who: p.id, field: 'money', delta: -cost.money });
  if (cost.campaignFunds)
    fx.push({ k: 'res', who: p.id, field: 'campaignFunds', delta: -cost.campaignFunds });
  if (cost.politicalCapital)
    fx.push({ k: 'res', who: p.id, field: 'politicalCapital', delta: -cost.politicalCapital });
  // `rest` returns energy at week end via flag; its own cost is zero.
  const stream = ctx.rng.fork('actions');
  const u = stream.next();
  const P = computeChance(s, actionId, params).value;
  const roll = def.noRoll
    ? { u, tier: 'success' as const, glitch: false }
    : rollTier(P, u, BALANCE.risky[actionId] === true);
  const costEv = emit(ctx, 'action_cost', [p.id], { actionId, cost }, 'hidden');
  applyEffects(ctx, fx, costEv.id);
  const out = def.resolve(ctx, params, roll);
  const ev = emit(
    ctx,
    out.type,
    out.actors,
    { ...out.payload, actionId, summaryHe: out.summaryHe, tier: roll.tier, chance: P },
    out.visibility ?? 'player',
  );
  applyEffects(ctx, out.effects, ev.id);
  out.extra?.(ctx);
  // Bookkeeping that is not an effect.
  if (['branch_activity', 'recruit_activists'].includes(actionId))
    s.flags['lastActivityWeek'] = s.clock.week;
  const pl = out.payload as {
    axis?: string;
    stance?: number;
    commitment?: number;
    problem?: boolean;
  };
  if (pl.axis && typeof pl.stance === 'number') {
    const id = newId('quo', ctx.ids);
    s.quotes[id] = {
      id,
      speakerId: p.id,
      week: s.clock.week,
      topic: pl.axis,
      stance: pl.stance,
      text: `${STANCE_WORD(pl.stance)} בנושא ${pl.axis}`,
      audience: 'national',
      commitment: (pl.commitment ?? 0) as 0 | 1 | 2 | 3,
    };
    ev.payload['quote'] = s.quotes[id]?.text;
  }
  if (actionId === 'meet' && params.targetId) {
    for (const pr of Object.values(s.promises))
      if (pr.status === 'open' && pr.targetId === params.targetId) s.flags[`met:${pr.id}`] = true;
  }
  if (ev.type === 'decision_resolved') void 0;
}

function trimLog(s: GameState): void {
  const limit = BALANCE.save.logLimit;
  if (s.log.length <= limit) return;
  const keep = new Set<string>();
  for (const m of Object.values(s.memories)) keep.add(m.sourceEventId);
  for (const n of s.news) keep.add(n.eventId);
  const head = s.log.slice(0, s.log.length - limit).filter((e) => keep.has(e.id));
  s.log = [...head, ...s.log.slice(s.log.length - limit)];
}

export function step(state: GameState, cmd: Command): StepResult {
  const events: GameEvent[] = [];
  const errors: EngineError[] = [];
  const next = produce(state, (draft) => {
    const rng = createRng(draft.rng);
    const ctx: Ctx = { s: draft as GameState, events, errors, rng, ids: rng.fork('ids') };
    if (draft.done) return void errors.push({ code: 'game_over', reasonHe: 'המשחק הסתיים' });
    switch (cmd.type) {
      case 'PLAYER_ACTION':
        playerAction(ctx, cmd.actionId, cmd.params);
        break;
      case 'END_WEEK':
        if (Object.keys(draft.pendingDecisions).length > 0)
          errors.push({
            code: 'decision_pending',
            reasonHe: 'יש החלטה ממתינה. צריך להכריע לפני סיום השבוע',
          });
        else {
          runEndWeek(ctx);
          trimLog(draft as GameState);
        }
        break;
      case 'RESOLVE_DECISION':
        resolveDecision(ctx, cmd.decisionId, cmd.optionId);
        break;
      case 'ORDER_INTERNAL_POLL': {
        const p = draft.characters[draft.playerId] as Character;
        if (p.resources.campaignFunds < BALANCE.polls.internalCost) {
          errors.push({ code: 'no_funds', reasonHe: 'אין מספיק כסף בקופת הקמפיין (4,000 ₪)' });
          break;
        }
        const ev = emit(
          ctx,
          'internal_poll',
          [p.id],
          { cost: BALANCE.polls.internalCost },
          'player',
        );
        applyEffects(
          ctx,
          [
            { k: 'res', who: p.id, field: 'campaignFunds', delta: -BALANCE.polls.internalCost },
            { k: 'flag', key: 'internalPollWeek', value: draft.clock.week },
          ],
          ev.id,
        );
        break;
      }
    }
  });
  if (errors.length) return { state, events: [], errors };
  return { state: next, events, errors };
}
