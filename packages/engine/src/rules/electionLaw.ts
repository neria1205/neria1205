import type { Id } from '../core/types';

export const TODO_VERIFY = 'TODO_VERIFY' as const;
export type Verified<T> = T | typeof TODO_VERIFY;

export interface ElectionLaw {
  id: string;
  effectiveFrom: string;
  seats: 120;
  /** Threshold in basis points of valid votes (3.25% = 325). */
  thresholdBp: number;
  surplusAgreementsAllowed: boolean;
  surplusRequiresBothPass: boolean;
  dissolutionToElectionDays: Verified<number>;
  listSubmissionDaysBefore: Verified<number>;
  pollBlackoutDays: Verified<number>;
}

export const LAWS: ElectionLaw[] = [
  {
    id: 'IL-2015',
    effectiveFrom: '2015-01-01',
    seats: 120,
    thresholdBp: 325,
    surplusAgreementsAllowed: true,
    surplusRequiresBothPass: true,
    dissolutionToElectionDays: TODO_VERIFY,
    listSubmissionDaysBefore: TODO_VERIFY,
    pollBlackoutDays: TODO_VERIFY,
  },
];

export function lawAt(dateISO: string): ElectionLaw {
  let found: ElectionLaw | undefined;
  for (const l of LAWS) if (l.effectiveFrom <= dateISO) found = l;
  const law = found ?? LAWS[0];
  if (!law) throw new Error('no election law defined');
  return law;
}

export function unverifiedLawFields(law: ElectionLaw): string[] {
  return (Object.entries(law) as Array<[string, unknown]>)
    .filter(([, v]) => v === TODO_VERIFY)
    .map(([k]) => k);
}

export type { Id };
