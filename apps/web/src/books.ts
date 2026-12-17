import { content } from '@ipg/content';
import type { GameState } from '@ipg/engine';
import type { Bookmark } from './components/Hemicycle';
import { t } from './i18n';

export interface Book {
  id: string;
  title: string;
  entries: Bookmark[];
  axes: string[];
  axisLabel: (k: string) => string;
  source?: string;
  unverified?: boolean;
  historical?: Array<{ key: string; name: string; note: string; foundedYear: number | null }>;
  game: boolean;
}

export function scenarioBook(): Book {
  const sc = content.scenarios.israel2026;
  const entries: Bookmark[] = [...sc.parties]
    .sort((a, b) => (a.ideology['diplomatic'] ?? 0) - (b.ideology['diplomatic'] ?? 0))
    .map((p) => ({
      key: p.key,
      name: p.name,
      shortName: p.shortName,
      color: p.color,
      seats: p.seats26,
      bloc: p.bloc,
      leaderName: p.leader.name,
      leaderRole: p.leader.role,
      collective: p.leader.collective,
      ideology: p.ideology,
      partners: p.partners,
      rivals: p.rivals,
      core: p.coreSegments,
      source: sc.source,
    }));
  return {
    id: sc.id,
    title: sc.nameHe,
    entries,
    axes: sc.axes,
    axisLabel: (k) => t(`explorer.axis.${k}`),
    source: sc.source,
    unverified: !sc.verified,
    historical: sc.historical,
    game: false,
  };
}

export function gameBook(s: GameState): Book {
  const election = Object.values(s.elections)
    .filter((e) => e.kind === 'knesset')
    .sort((a, b) => b.week - a.week)[0];
  const poll = s.polls[s.polls.length - 1];
  const seatsOf = (id: string, target: number): number =>
    election?.seats[id] ?? poll?.seats[id] ?? target;
  let entries: Bookmark[] = Object.values(s.parties).map((p) => ({
    key: p.id,
    name: p.name,
    shortName: p.shortName,
    color: p.color,
    seats: seatsOf(p.id, p.seatTarget),
    bloc: 'game',
    leaderName: s.characters[p.leaderId]?.name ?? '',
    leaderRole: t('explorer.leader'),
    ideology: { ...p.ideology },
    prevSeats: p.seatTarget,
  }));
  // make sure the seat total is exactly 120 for display (poll seats already are; guard anyway)
  const sum = entries.reduce((a, b) => a + b.seats, 0);
  if (sum !== 120 && entries.length) {
    const top = [...entries].sort((a, b) => b.seats - a.seats)[0]!;
    entries = entries.map((e) => (e.key === top.key ? { ...e, seats: e.seats + (120 - sum) } : e));
  }
  entries.sort((a, b) => (a.ideology['religionState'] ?? 0) - (b.ideology['religionState'] ?? 0));
  const labels: Record<string, string> = {
    security: t('ui.axes.security'),
    economy: t('ui.axes.economy'),
    religionState: t('ui.axes.religionState'),
    judiciary: t('ui.axes.judiciary'),
  };
  return {
    id: 'game',
    title: t('explorer.gameBook'),
    entries,
    axes: ['security', 'economy', 'religionState', 'judiciary'],
    axisLabel: (k) => labels[k] ?? k,
    game: true,
  };
}
