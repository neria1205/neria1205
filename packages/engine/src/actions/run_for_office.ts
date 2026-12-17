import { BALANCE } from '../rules/balance';
import type { Effect } from '../core/ctx';
import type { GameState } from '../core/types';
import {
  hasPosition,
  no,
  ok,
  player,
  playerParty,
  seniority,
  computeChance,
  type ActionDef,
  type Params,
} from './common';

export function registrationWindow(s: GameState, partyId: string): { open: number; close: number } {
  const pw = s.clock.primariesWeek[partyId] ?? s.clock.electionWeek - BALANCE.primariesLeadWeeks;
  return { open: pw - BALANCE.primariesRegOpenBefore, close: pw - BALANCE.primariesRegCloseBefore };
}

export function candidacyKinds(
  s: GameState,
): Array<{ kind: NonNullable<Params['kind']>; labelHe: string; ok: boolean; reasonHe?: string }> {
  const p = player(s);
  const party = playerParty(s);
  const w = s.clock.week;
  const out: Array<{
    kind: NonNullable<Params['kind']>;
    labelHe: string;
    ok: boolean;
    reasonHe?: string;
  }> = [];
  const already = (k: string): boolean =>
    s.candidacies.some((c) => c.characterId === p.id && c.kind === k);
  const push = (kind: string, labelHe: string, cond: string | null): void => {
    out.push({ kind, labelHe, ok: cond === null, ...(cond ? { reasonHe: cond } : {}) });
  };
  if (!party)
    return [
      { kind: 'primaries', labelHe: 'פריימריז', ok: false, reasonHe: 'צריך להיות חבר במפלגה' },
    ];
  const sen = seniority(s, p);
  if (party.type === 'primaries') {
    push(
      'central_committee',
      'חבר מרכז המפלגה',
      already('central_committee')
        ? 'כבר נרשמת'
        : w >= BALANCE.centralCommitteeWeek
          ? 'הבחירות כבר התקיימו'
          : !hasPosition(p, 'member')
            ? 'צריך להיות מתפקד'
            : sen < BALANCE.centralSeniorityWeeks
              ? `צריך ותק ${BALANCE.centralSeniorityWeeks} שבועות`
              : p.resources.politicalCapital < BALANCE.centralMinPC
                ? `צריך ${BALANCE.centralMinPC} הון פוליטי`
                : null,
    );
    push(
      'branch_chair',
      'יו"ר סניף',
      already('branch_chair')
        ? 'כבר נרשמת'
        : w >= BALANCE.branchChairWeek
          ? 'הבחירות כבר התקיימו'
          : !hasPosition(p, 'member')
            ? 'צריך להיות מתפקד'
            : sen < 26
              ? 'צריך ותק 26 שבועות'
              : null,
    );
    const win = registrationWindow(s, party.id);
    push(
      'primaries',
      'פריימריז (מקום ברשימה)',
      already('primaries')
        ? 'כבר נרשמת'
        : s.flags['primariesDone']
          ? 'הפריימריז הסתיימו'
          : w < win.open
            ? `הרישום נפתח בשבוע ${win.open}`
            : w > win.close
              ? 'הרישום נסגר'
              : sen < party.listRules.runSeniorityWeeks
                ? `צריך ותק ${party.listRules.runSeniorityWeeks} שבועות (יש לך ${sen})`
                : p.resources.campaignFunds < party.listRules.candidacyFee
                  ? `דמי מועמדות ${party.listRules.candidacyFee.toLocaleString('he-IL')} ₪ מקופת הקמפיין`
                  : null,
    );
  } else if (party.type === 'leader') {
    const win = registrationWindow(s, party.id);
    push(
      'leader_list',
      'מועמדות לרשימת היו"ר (שריון)',
      already('leader_list')
        ? 'כבר נרשמת'
        : w < win.open
          ? `הרישום נפתח בשבוע ${win.open}`
          : w > win.close
            ? 'הרישום נסגר'
            : sen < 26
              ? 'צריך ותק 26 שבועות'
              : null,
    );
  }
  return out;
}

export const runForOffice: ActionDef = {
  id: 'run_for_office',
  labelHe: 'הגשת מועמדות',
  category: 'party',
  needsTarget: 'candidacy',
  descriptionHe: 'להירשם להתמודדות: מרכז, יו"ר סניף או פריימריז/רשימה.',
  cost: (s, p) => ({
    ...BALANCE.actions.run_for_office,
    campaignFunds: p.kind === 'primaries' ? (playerParty(s)?.listRules.candidacyFee ?? 0) : 0,
  }),
  available(s, p) {
    if (!p.kind) return no('בחר סוג התמודדות');
    const k = candidacyKinds(s).find((x) => x.kind === p.kind);
    return k?.ok ? ok : no(k?.reasonHe ?? 'לא זמין');
  },
  chance: (s, p) => computeChance(s, 'run_for_office', p),
  noRoll: true,
  resolve(ctx, p) {
    const s = ctx.s;
    const pl = player(s);
    const party = playerParty(s)!;
    const kind = p.kind as 'central_committee' | 'branch_chair' | 'primaries' | 'leader_list';
    const effects: Effect[] = [];
    if (kind === 'primaries')
      effects.push({
        k: 'res',
        who: pl.id,
        field: 'campaignFunds',
        delta: -party.listRules.candidacyFee,
      });
    return {
      type: 'party_candidate_registered',
      actors: [pl.id],
      payload: { kind, partyId: party.id },
      effects,
      visibility: 'public',
      summaryHe: 'נרשמת להתמודדות.',
      extra: (c) => {
        c.s.candidacies.push({ characterId: pl.id, kind, partyId: party.id, week: c.s.clock.week });
      },
    };
  },
};
