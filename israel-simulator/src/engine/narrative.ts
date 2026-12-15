/**
 * Narrative / interpretation provider hook.
 * The simulation is fully deterministic offline (engine/interpret.ts + templated headlines).
 * An LLM-backed provider can implement this interface server-side (API keys must NEVER be shipped
 * in frontend code). No provider is connected in this build: `connectedProvider` is null and the UI
 * says so honestly.
 */
export interface NarrativeProvider {
  describeEvent(ctx: unknown): Promise<string>
  interpretCommand(text: string): Promise<{ stance: Record<string, number>; note: string }>
}
export const connectedProvider: NarrativeProvider | null = null
