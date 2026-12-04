import { content, getPack } from '@ipg/content';
import {
  legalActions,
  step,
  type ActionId,
  type GameState,
  type Command,
  forecastPlayer,
} from '@ipg/engine';
import { createRng } from '@ipg/engine';

export type BotName = 'random' | 'recruiter' | 'media' | 'networker';
export const BOTS: BotName[] = ['random', 'recruiter', 'media', 'networker'];

const WEIGHTS: Record<BotName, Partial<Record<ActionId, number>>> = {
  random: {},
  recruiter: { recruit_members: 6, recruit_activists: 4, branch_activity: 2, fundraise: 2 },
  media: { social_post: 5, interview: 5, take_stance: 4, branch_activity: 1 },
  networker: {
    meet: 5,
    do_favor: 3,
    ask_endorsement: 4,
    request_intro: 3,
    call_in_favor: 3,
    recruit_members: 2,
    branch_activity: 2,
    investigate: 1,
  },
};

export interface RunStats {
  state: GameState;
  actions: Record<string, number>;
  tuSpent: number;
  slot: number | undefined;
  realistic: boolean;
}

export function resolveAll(s: GameState, pick: (n: number) => number): GameState {
  for (const d of Object.values(s.pendingDecisions)) {
    const t = content.events.find((e) => e.id === d.templateId);
    if (!t) continue;
    s = step(s, {
      type: 'RESOLVE_DECISION',
      decisionId: d.id,
      optionId: t.options[pick(t.options.length)]!.id,
    }).state;
  }
  return s;
}

export function runBot(initial: GameState, bot: BotName, seedForBot: number): RunStats {
  let s = initial;
  const rng = createRng({ seed: seedForBot, cursors: {} }).fork(`bot:${bot}`);
  const actions: Record<string, number> = {};
  let tuSpent = 0;
  const partyKey = getPack(initial.meta.scenarioId).mainKey;
  let guard = 0;
  while (!s.done && guard++ < 400) {
    // Always join Metzuda first.
    const pl = s.characters[s.playerId]!;
    if (!pl.partyId) {
      const pid = Object.values(s.parties).find((p) => p.key === partyKey)!.id;
      const r = step(s, {
        type: 'PLAYER_ACTION',
        actionId: 'join_party',
        params: { partyId: pid },
      });
      if (!r.errors.length) {
        s = r.state;
        actions['join_party'] = (actions['join_party'] ?? 0) + 1;
      }
    }
    let legalCache: ReturnType<typeof legalActions> = [];
    for (let i = 0; i < 12; i++) {
      if (i % 4 === 0) legalCache = legalActions(s);
      const legal = legalCache.filter((a) => a.actionId !== 'join_party' && a.actionId !== 'rest');
      const cand = legal.filter((a) => a.actionId === 'run_for_office');
      let choice = cand.length ? cand[0] : undefined;
      if (!choice) {
        if (!legal.length) break;
        const w = WEIGHTS[bot];
        const weighted = legal.map((a) => ({
          item: a,
          weight: bot === 'random' ? 1 : (w[a.actionId] ?? 0.15),
        }));
        choice = rng.weighted(weighted);
      }
      if (pl.resources.energy < 30 && s.characters[s.playerId]!.resources.energy < 20) {
        const r = step(s, { type: 'PLAYER_ACTION', actionId: 'rest', params: {} });
        if (!r.errors.length) s = r.state;
        break;
      }
      const cmd: Command = {
        type: 'PLAYER_ACTION',
        actionId: choice.actionId,
        params: choice.params,
      };
      const before = s.characters[s.playerId]!.resources.tu;
      const r = step(s, cmd);
      if (r.errors.length) {
        legalCache = legalCache.filter((x) => x !== choice);
        if (legalCache.length === 0) break;
        continue;
      }
      s = r.state;
      tuSpent += before - s.characters[s.playerId]!.resources.tu;
      actions[choice.actionId] = (actions[choice.actionId] ?? 0) + 1;
    }
    // Campaign canvass is covered by random picks; resolve decisions then end the week.
    s = resolveAll(s, (n) => rng.int(0, n - 1));
    const r = step(s, { type: 'END_WEEK' });
    if (r.errors.length) {
      s = resolveAll(s, (n) => rng.int(0, n - 1));
      continue;
    }
    s = r.state;
  }
  const prm = s.elections[`prm_${partyKey}`];
  const slot = prm?.playerSlot;
  const k = s.elections['knesset'];
  const realistic =
    slot !== undefined &&
    slot <= (k?.seats[Object.values(s.parties).find((p) => p.key === partyKey)!.id] ?? 0) + 0;
  void forecastPlayer;
  return { state: s, actions, tuSpent, slot, realistic };
}
