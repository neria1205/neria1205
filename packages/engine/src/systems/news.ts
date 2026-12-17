import { content } from '@ipg/content';
import { BALANCE } from '../rules/balance';
import { formatTemplate } from '../narrative/format';
import { newId } from '../core/ids';
import type { Ctx } from '../core/ctx';
import type { Character, GameEvent, GameState, NewsItem } from '../core/types';

const IMPORTANCE: Record<string, number> = {
  election_result: 100,
  primaries_result: 80,
  poll_published: 30,
  gaffe: 45,
  social_post_viral: 40,
  promise_broken: 50,
  promise_kept: 20,
  npc_attack: 35,
  npc_endorse: 30,
  party_candidate_registered: 25,
  quote_made: 15,
};

function nameOf(s: GameState, id: string | undefined): string {
  return (id && s.characters[id]?.name) || '';
}

const REAL_SAFE = new Set(['election_result', 'primaries_result', 'poll_published']);

export function headlineFor(s: GameState, ev: GameEvent, pickIdx: number): string | undefined {
  // Real public figures appear only in neutral facts (results, polls), never in invented stories (D-029).
  const bound = Object.values((ev.payload['bindings'] ?? {}) as Record<string, string>);
  if (!REAL_SAFE.has(ev.type) && [...ev.actors, ...bound].some((id) => s.characters[id]?.real))
    return undefined;
  const env = {
    vars: {} as Record<string, string>,
    chars: {} as Record<string, Pick<Character, 'gender'> | undefined>,
  };
  const actor = ev.actors[0];
  const target = ev.actors[1];
  env.vars['actor'] = nameOf(s, actor);
  env.vars['target'] = nameOf(s, target);
  env.chars['actor'] = actor ? s.characters[actor] : undefined;
  env.chars['target'] = target ? s.characters[target] : undefined;
  const p = ev.payload;
  for (const k of ['quote', 'topic', 'party', 'winner', 'leader', 'n'])
    env.vars[k] = String(p[k] ?? '');
  let templates: string[] | undefined;
  if (ev.type.startsWith('event:')) {
    const t = content.events.find((e) => e.id === ev.type.slice(6));
    templates = t?.headlines;
    const b = (p['bindings'] ?? {}) as Record<string, string>;
    for (const [k, id] of Object.entries(b)) {
      env.vars[k] = nameOf(s, id);
      env.chars[k] = s.characters[id];
    }
  } else templates = content.headlines[ev.type];
  if (!templates?.length) return undefined;
  const raw = templates[pickIdx % templates.length] as string;
  return formatTemplate(raw.replace(/\{(\$[a-zA-Z]+)\}/g, '{$1}'), env).replace(/\{[^}]*\}/g, '');
}

export function composeNews(ctx: Ctx): void {
  const s = ctx.s;
  const rng = ctx.rng.fork('news');
  const scored = ctx.events
    .filter((e) => e.visibility === 'public')
    .map((e) => ({
      e,
      score: (e.type.startsWith('event:') ? 40 : (IMPORTANCE[e.type] ?? 0)) + (e.causedBy ? 5 : 0),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || (a.e.id < b.e.id ? -1 : 1))
    .slice(0, BALANCE.news.headlinesPerWeek);
  for (const { e, score } of scored) {
    const outlet = rng.pick(s.outlets);
    const text = headlineFor(s, e, rng.int(0, 99));
    if (!text) continue;
    const item: NewsItem = {
      id: newId('nws', ctx.ids),
      week: s.clock.week,
      headline: text,
      eventId: e.id,
      importance: score,
      outlet: outlet.name,
    };
    s.news.push(item);
  }
}
