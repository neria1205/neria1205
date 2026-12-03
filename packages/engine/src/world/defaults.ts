import type { PlayerConfig } from './generate';

export function defaultConfig(seed: number, over: Partial<PlayerConfig> = {}): PlayerConfig {
  return {
    name: 'שחקן',
    gender: 'm',
    cityId: 'petah_tikva',
    archetype: 'student_chair',
    traits: ['charismatic', 'ambitious'],
    skillPoints: { organizing: 8, rhetoric: 6, negotiation: 6 },
    ideology: { security: 40, economy: 20, religionState: -10, judiciary: 30 },
    difficulty: 'normal',
    seed,
    ...over,
  };
}
