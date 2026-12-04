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
import {
  characterSchema,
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

export const content = {
  segments: z.array(segmentSchema).parse(segmentsRaw),
  parties: z.array(partySchema).parse(partiesRaw),
  characters: z.array(characterSchema).parse(charactersRaw),
  names: namesSchema.parse(namesRaw),
  cities: z.array(citySchema).parse(citiesRaw),
  events: z.array(eventSchema).parse(eventsRaw),
  headlines: headlinesSchema.parse(headlinesRaw),
  loyalty: loyaltySchema.parse(loyaltyRaw),
  scenarios: { israel2026: scenarioSchema.parse(israel2026Raw) },
};
export type Content = typeof content;
export const CONTENT_VERSION = '1.0.0';
