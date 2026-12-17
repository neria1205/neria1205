import type { Rng, Stream } from './rng';
import { newId } from './ids';
import type { EngineError, GameEvent, GameState, Id } from './types';

export interface Ctx {
  s: GameState;
  events: GameEvent[];
  errors: EngineError[];
  rng: Rng;
  ids: Stream;
}

export type Effect =
  | {
      k: 'res';
      who: Id;
      field:
        | 'money'
        | 'campaignFunds'
        | 'politicalCapital'
        | 'activists'
        | 'recruitedMembers'
        | 'energy'
        | 'tu';
      delta: number;
    }
  | {
      k: 'rel';
      from: Id;
      to: Id;
      field: 'trust' | 'respect' | 'affinity' | 'fear' | 'rivalry' | 'dependence';
      delta: number;
    }
  | { k: 'info'; from: Id; to: Id; delta: number }
  | { k: 'recog'; who: Id; seg: string; delta: number }
  | { k: 'fav'; who: Id; seg: string; delta: number }
  | {
      k: 'memory';
      holder: Id;
      about: Id;
      kind: import('./types').MemoryKind;
      weight?: number;
      victim?: Id;
    }
  | { k: 'favor'; debtor: Id; creditor: Id; size: 1 | 2 | 3 }
  | { k: 'favorRedeem'; favorId: Id }
  | { k: 'position'; who: Id; position: import('./types').Position }
  | { k: 'party'; who: Id; partyId: Id | null }
  | { k: 'camp'; who: Id; campId: Id | null }
  | {
      k: 'partyStat';
      partyId: Id;
      field: 'cohesion' | 'organization' | 'brand' | 'momentum' | 'members' | 'treasury';
      delta: number;
    }
  | { k: 'flag'; key: string; value: boolean | number | string }
  | {
      k: 'mood';
      seg: string;
      field: 'economyAnxiety' | 'securityAnxiety' | 'antiEstablishment';
      delta: number;
    }
  | { k: 'employment'; who: Id; value: 'full' | 'part' | 'none' }
  | { k: 'scandal'; who: Id; value: number }
  | { k: 'endorse'; who: Id; delta: number }
  | { k: 'label'; who: Id; label: string }
  | { k: 'retire'; who: Id };

export function emit(
  ctx: Ctx,
  type: string,
  actors: Id[],
  payload: Record<string, unknown> = {},
  visibility: GameEvent['visibility'] = 'player',
  causedBy?: Id,
): GameEvent {
  const ev: GameEvent = {
    id: newId('evt', ctx.ids),
    week: ctx.s.clock.week,
    type,
    actors,
    payload,
    visibility,
    ...(causedBy ? { causedBy } : {}),
  };
  ctx.s.log.push(ev);
  ctx.events.push(ev);
  return ev;
}
