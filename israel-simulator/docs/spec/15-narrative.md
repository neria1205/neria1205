# 15 — Narrative Layer (LLM)

## Role
The narrative layer writes **text only**: headlines, event descriptions, speeches, dialogue, character reactions and news reports. It never changes `World`.

## Interface
```ts
interface NarrativeProvider {
  generate<T>(kind: NarrativeKind, context: NarrativeContext, schema: ZodSchema<T>): Promise<T>
}
```

There are two providers:
- `AnthropicProvider`, called through the proxy or user key described in `docs/DECISIONS.md`.
- `TemplateProvider`, which is deterministic and offline. It is the default in tests.

## Rules
- The context contains only the relevant slice of state, never the whole world.
- Output is structured JSON, validated with Zod. If it's invalid, retry once, then fall back to a template.
- If the LLM returns suggested "choices", they map only to existing `Action` types, and the engine validates them.
- Cache by a hash of `(kind, context)`.
- Prompt templates live in `/prompts`, one file per `NarrativeKind`, and are written in Hebrew.
- The real-person rules from `03-characters.md` are included in every prompt that involves a real character. The output is also checked against a blocklist before it's displayed.
- Fictional media and platform names are used by default.
