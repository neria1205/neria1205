import { BALANCE } from '../rules/balance';
import type { Character, GameState, Id } from '../core/types';
import { getRel } from '../systems/relations';
import { player } from './common';

export function accessible(
  s: GameState,
  t: Character,
): { ok: true } | { ok: false; reasonHe: string } {
  const p = player(s);
  if (t.id === p.id) return { ok: false, reasonHe: 'זו הדמות שלך' };
  if (!t.active) return { ok: false, reasonHe: 'הדמות פרשה מהזירה' };
  const rel = getRel(s, p.id, t.id);
  const sameBranch = !!p.partyId && t.partyId === p.partyId && t.city === p.city;
  const intro = s.flags[`intro:${t.id}`] === true;
  const contact = s.flags[`contact:${t.id}`] === true;
  const base = sameBranch || rel.information >= 1 || intro || contact;
  if (!base) return { ok: false, reasonHe: 'אין לך גישה: צריך להכיר דרך מכר או לפגוש בסניף' };
  const isLeader = Object.values(s.parties).some((x) => x.leaderId === t.id);
  const isMk = t.positions.some((x) => x.kind === 'mk' && x.toWeek === undefined);
  const pc = p.resources.politicalCapital;
  if (isLeader && !(pc >= BALANCE.accessLeaderPC && (rel.information >= 1 || intro || contact)))
    return {
      ok: false,
      reasonHe: `ליו"ר מפלגה צריך הון פוליטי ${BALANCE.accessLeaderPC}+ והיכרות`,
    };
  if (isMk && !isLeader && !(pc >= BALANCE.accessMkPC || rel.information >= 1 || intro || contact))
    return { ok: false, reasonHe: `לח"כ צריך הון פוליטי ${BALANCE.accessMkPC}+ או היכרות` };
  return { ok: true };
}

export function targetsFor(s: GameState): Character[] {
  return Object.values(s.characters)
    .filter((c) => !c.isPlayer && c.active && accessible(s, c).ok)
    .sort((a, b) => (a.id < b.id ? -1 : 1));
}

export function introOptions(s: GameState, targetId: Id): Character[] {
  const p = player(s);
  return Object.values(s.characters).filter((c) => {
    if (c.isPlayer || c.id === targetId) return false;
    const toMe = getRel(s, c.id, p.id);
    const knows =
      !!s.relations[`${c.id}>${targetId}`] ||
      (c.partyId && c.partyId === s.characters[targetId]?.partyId);
    return toMe.trust >= 20 && knows;
  });
}
