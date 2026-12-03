import { BALANCE } from '../rules/balance';
import type { Explained, GameState } from '../core/types';

/** Why next week's time and energy look the way they do (for UI tooltips). */
export function explainRecovery(s: GameState): {
  tu: Explained<number>;
  energy: Explained<number>;
  money: Explained<number>;
} {
  const r = s.characters[s.playerId]!.resources;
  const t = s.characters[s.playerId]!.traits as string[];
  const rested = s.flags['rested'] === true;
  const E = BALANCE.energy;
  const energyAfter = Math.min(
    E.max,
    r.energy + E.weekly + (rested ? E.rest : 0) + (t.includes('introvert') ? 5 : 0),
  );
  const job =
    r.employment === 'full' ? BALANCE.tu.full : r.employment === 'part' ? BALANCE.tu.part : 0;
  const fatigue =
    energyAfter < E.low ? BALANCE.tu.fatigueLow : energyAfter < E.mid ? BALANCE.tu.fatigueMid : 0;
  const tuBd = [
    { label: 'בסיס', delta: BALANCE.tu.base },
    ...(t.includes('ambitious') ? [{ label: 'שאפתן', delta: 1 }] : []),
    ...(job ? [{ label: 'עבודה', delta: -job }] : []),
    ...(fatigue ? [{ label: 'עייפות', delta: -fatigue }] : []),
  ];
  const tuV = Math.max(
    BALANCE.tu.min,
    Math.min(
      BALANCE.tu.max,
      tuBd.reduce((a, b) => a + b.delta, 0),
    ),
  );
  const income = BALANCE.income[r.employment];
  return {
    tu: { value: tuV, breakdown: tuBd },
    energy: {
      value: energyAfter,
      breakdown: [
        { label: 'התחדשות שבועית', delta: E.weekly },
        ...(rested ? [{ label: 'מנוחה ומשפחה', delta: E.rest }] : []),
        ...(t.includes('introvert') ? [{ label: 'מופנם', delta: 5 }] : []),
      ],
    },
    money: {
      value: income - BALANCE.income.livingWeekly,
      breakdown: [
        { label: 'הכנסה', delta: income },
        { label: 'מחיה', delta: -BALANCE.income.livingWeekly },
      ],
    },
  };
}
