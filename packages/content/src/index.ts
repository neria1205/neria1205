import { z } from 'zod';
import segmentsRaw from './data/segments.json';
import partiesRaw from './data/parties.json';
import charactersRaw from './data/characters.json';
import namesRaw from './data/names.json';
import citiesRaw from './data/cities.json';
import eventsRaw from './data/events.json';
import headlinesRaw from './data/headlines.json';
import loyaltyRaw from './data/loyalty.json';
import israel2026Raw from './data/scenario_israel2026.json';
import coalitionRaw from './data/coalition.json';
import { buildIsraelPack, type Pack, type ScenarioId } from './packs';
import {
  characterSchema,
  coalitionDataSchema,
  citySchema,
  eventSchema,
  headlinesSchema,
  loyaltySchema,
  namesSchema,
  partySchema,
  scenarioSchema,
  segmentSchema,
} from './schemas';

export * from './schemas';
export * from './packs';

export const content = {
  segments: z.array(segmentSchema).parse(segmentsRaw),
  parties: z.array(partySchema).parse(partiesRaw),
  characters: z.array(characterSchema).parse(charactersRaw),
  names: namesSchema.parse(namesRaw),
  cities: z.array(citySchema).parse(citiesRaw),
  events: z.array(eventSchema).parse(eventsRaw),
  headlines: headlinesSchema.parse(headlinesRaw),
  loyalty: loyaltySchema.parse(loyaltyRaw),
  coalition: coalitionDataSchema.parse(coalitionRaw),
  scenarios: { israel2026: scenarioSchema.parse(israel2026Raw) },
};
export type Content = typeof content;

const FICTIONAL_MIX: Pack['memberMix'] = {
  metzuda: {
    traditional_periphery: 0.4,
    secular_right: 0.25,
    secular_center: 0.1,
    religious_zionist: 0.1,
    russian_speaking: 0.1,
    kibbutz_moshav: 0.05,
  },
  maagal: {
    secular_left: 0.45,
    kibbutz_moshav: 0.2,
    secular_center: 0.2,
    young_first_time: 0.1,
    arab_secular: 0.05,
  },
  shorashim: { religious_zionist: 0.7, traditional_periphery: 0.15, secular_right: 0.15 },
};
const FICTIONAL_GEN: Pack['generated'] = {
  metzuda: { mks: 9, chairs: 2 },
  yesod: { mks: 6, chairs: 0 },
  maagal: { mks: 4, chairs: 2 },
  shorashim: { mks: 4, chairs: 2 },
  shaarei_zion: { mks: 2, chairs: 0 },
  degel: { mks: 2, chairs: 0 },
  tzaad: { mks: 2, chairs: 0 },
  aljisr: { mks: 2, chairs: 0 },
};
const fictionalPack: Pack = {
  id: 'fictional',
  parties: content.parties,
  characters: content.characters,
  loyalty: content.loyalty,
  memberMix: FICTIONAL_MIX,
  generated: FICTIONAL_GEN,
  poolSize: { metzuda: 60, maagal: 30, shorashim: 24 },
  mainKey: 'metzuda',
  youngKeys: ['metzuda', 'maagal', 'shorashim'],
};
let israelPack: Pack | undefined;
export function getPack(id: ScenarioId = 'fictional'): Pack {
  if (id === 'fictional') return fictionalPack;
  israelPack ??= buildIsraelPack(content.scenarios.israel2026, { characters: content.characters });
  return israelPack;
}
export const CONTENT_VERSION = '1.0.0';
