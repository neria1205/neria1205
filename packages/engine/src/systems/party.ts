import { BALANCE } from '../rules/balance';
import type { Ctx } from '../core/ctx';
import type { GameState } from '../core/types';
import { getRel } from './relations';

export function partyTick(ctx: Ctx): void {
  const s: GameState = ctx.s;
  const B = BALANCE.party;
  const w = s.clock.week;
  for (const p of Object.values(s.parties)) {
    // Cohesion pulls toward target; camp-leader rivalry drags it down.
    let rivalrySum = 0;
    for (const a of p.campIds)
      for (const b of p.campIds) {
        if (a === b) continue;
        const la = s.camps[a]?.leaderId;
        const lb = s.camps[b]?.leaderId;
        if (la && lb) rivalrySum += getRel(s, la, lb).rivalry + 20;
      }
    p.cohesion +=
      (B.cohesionTarget - p.cohesion) * B.cohesionPull - (B.rivalryDrag * rivalrySum) / 100;
    p.cohesion = Math.max(0, Math.min(100, p.cohesion));
    // Members follow brand and the primaries run-up.
    if (p.members > 0) {
      const pw = s.clock.primariesWeek[p.id];
      const pre = pw !== undefined && w >= pw - B.membersGrowthWeeks && w < pw;
      const brandDrift = ((p.brand - 50) / 5000) * 1;
      p.members = Math.round(
        p.members * (1 + brandDrift + (pre ? B.membersGrowthPrePrimaries : 0)),
      );
    }
    for (const cid of p.campIds) {
      const camp = s.camps[cid];
      if (!camp) continue;
      const recruited = camp.memberIds.reduce(
        (a, m) => a + (s.characters[m]?.resources.recruitedMembers ?? 0),
        0,
      );
      camp.strength = Math.max(
        15,
        Math.min(95, camp.strength + Math.min(0.5, recruited / 4000) - 0.15),
      );
    }
  }
  void ctx;
}
