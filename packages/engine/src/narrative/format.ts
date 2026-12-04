import type { Character } from '../core/types';

/** Grammatical gender helper (SPEC §10). */
export const he = {
  gender(c: Pick<Character, 'gender'> | undefined, m: string, f: string): string {
    return c?.gender === 'f' ? f : m;
  },
};

export interface FormatEnv {
  vars: Record<string, string>;
  chars: Record<string, Pick<Character, 'gender'> | undefined>;
}

/** {name} variable, {name:[זכר/נקבה]} gender-inflected word. */
export function formatTemplate(tpl: string, env: FormatEnv): string {
  return tpl.replace(
    /\{([^}:]+)(?::\[([^\]/]+)\/([^\]]+)\])?\}/g,
    (_m, key: string, m?: string, f?: string) => {
      if (m !== undefined && f !== undefined) return he.gender(env.chars[key], m, f);
      return env.vars[key] ?? '';
    },
  );
}

export interface NarrativeRequest {
  kind: 'headline' | 'event_text' | 'dialogue' | 'weekly_summary';
  facts: {
    entities: Array<{ id: string; name: string; role: string }>;
    numbers: Record<string, number>;
    eventIds: string[];
  };
  tone?: 'neutral' | 'satirical' | 'dramatic';
}
export interface NarrativeProvider {
  generate(req: NarrativeRequest): Promise<string>;
}
export class TemplateProvider implements NarrativeProvider {
  constructor(
    private readonly templates: string[],
    private readonly env: FormatEnv,
  ) {}
  generate(req: NarrativeRequest): Promise<string> {
    const t = this.templates[req.facts.eventIds.length % this.templates.length] ?? '';
    return Promise.resolve(formatTemplate(t, this.env));
  }
}

/** Every number in the text must be in facts.numbers; every name in the text must be a known entity. */
export function validateNarrative(
  text: string,
  req: NarrativeRequest,
  knownNames: string[] = [],
): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  const nums = new Set(Object.values(req.facts.numbers).map((n) => String(n)));
  for (const m of text.match(/\d+(?:[.,]\d+)?/g) ?? [])
    if (!nums.has(m.replace(',', '.'))) issues.push(`מספר שלא מופיע בעובדות: ${m}`);
  const allowed = new Set(req.facts.entities.map((e) => e.name));
  for (const n of knownNames)
    if (text.includes(n) && !allowed.has(n)) issues.push(`שם שלא מופיע בעובדות: ${n}`);
  return { ok: issues.length === 0, issues };
}
