// Used by the embedded single-page build, where service workers are unavailable.
export function registerSW(_opts?: unknown): () => Promise<void> {
  void _opts;
  return async () => {};
}
