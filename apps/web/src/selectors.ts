import {
  ACTIONS,
  ACTION_ORDER,
  BALANCE,
  getRel,
  legalActions,
  targetsFor,
  type ActionId,
  type GameState,
  type Id,
  type Params,
  type Relation,
} from '@ipg/engine';
import { t, fmt } from './i18n';

export const player = (s: GameState) => s.characters[s.playerId]!;
export const playerParty = (s: GameState) => {
  const p = player(s);
  return p.partyId ? s.parties[p.partyId] : undefined;
};
export const dateText = (iso: string): string =>
  new Intl.DateTimeFormat('he-IL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
export const weeksToElection = (s: GameState): number =>
  Math.max(0, s.clock.electionWeek - s.clock.week);
export const lastPoll = (s: GameState) => s.polls[s.polls.length - 1];
export const relOf = (s: GameState, id: Id): Relation => getRel(s, s.playerId, id);

export function paramLabel(s: GameState, a: ActionId, p: Params): string {
  const nm = (id?: Id): string => (id ? (s.characters[id]?.name ?? '') : '');
  if (p.viaId && p.targetId) return t('ui.viaLabel', { a: nm(p.targetId), b: nm(p.viaId) });
  if (p.axis)
    return t('ui.stanceLabel', {
      a: t(`ui.axes.${p.axis}`),
      b: t(`ui.stanceWord.${p.stance ?? 0}`),
    });
  if (p.kind) return t(`ui.kinds.${p.kind}`);
  if (p.partyId) return s.parties[p.partyId]?.name ?? '';
  if (p.favorId) {
    const f = s.favors[p.favorId];
    return t('ui.favorLabel', { a: nm(f?.debtorId) });
  }
  if (p.targetId)
    return p.offer && p.offer !== 'none'
      ? `${nm(p.targetId)} · ${t(`actions.offers.${p.offer}`)}`
      : nm(p.targetId) + (a === 'ask_endorsement' ? ` · ${t('actions.offers.none')}` : '');
  return '';
}

export interface ActionRow {
  id: ActionId;
  label: string;
  description: string;
  category: string;
  variants: Array<{ key: string; label: string; params: Params }>;
  lockedReason?: string;
}
export function actionRows(s: GameState): ActionRow[] {
  const legal = legalActions(s, { budgetOnly: false });
  return ACTION_ORDER.map((id) => {
    const def = ACTIONS[id];
    const variants = legal
      .filter((l) => l.actionId === id)
      .map((l, i) => ({ key: `${id}:${i}`, label: paramLabel(s, id, l.params), params: l.params }));
    const row: ActionRow = {
      id,
      label: def.labelHe,
      description: def.descriptionHe,
      category: def.category,
      variants,
    };
    if (!variants.length) {
      const a = def.available(s, {});
      row.lockedReason = a.ok ? t('actions.noTargets') : a.reasonHe;
    }
    return row;
  });
}
export const actionCost = (s: GameState, id: ActionId, p: Params) => ACTIONS[id].cost(s, p);
export const actionChance = (s: GameState, id: ActionId, p: Params) =>
  ACTIONS[id].noRoll ? undefined : ACTIONS[id].chance(s, p);
export const knownPeople = (s: GameState): Id[] => {
  const ids = new Set<Id>(targetsFor(s).map((c) => c.id));
  for (const c of Object.values(s.characters))
    if (!c.isPlayer && relOf(s, c.id).information > 0) ids.add(c.id);
  return [...ids].filter((id) => s.characters[id]?.alive);
};
export const goalKey = (s: GameState): string => {
  const p = player(s);
  const kinds = new Set(p.positions.filter((x) => x.toWeek === undefined).map((x) => x.kind));
  if (!p.partyId) return 'join';
  if (s.done) return 'done';
  if (kinds.has('party_list_candidate') || kinds.has('mk')) return 'campaign';
  if (s.candidacies.some((c) => c.characterId === p.id && c.kind === 'primaries'))
    return 'primaries';
  if (kinds.has('central_committee') || kinds.has('branch_chair')) return 'leader';
  if (p.resources.recruitedMembers >= 20) return 'central';
  return 'build';
};
export const money = (n: number): string => t('ui.moneyLine', { n: fmt(n) });
export const energyLow = (s: GameState): boolean => player(s).resources.energy < BALANCE.energy.low;
