/** True when built as a single embedded web page (no service worker, downloads or microphone). */
export const EMBEDDED = import.meta.env.VITE_TARGET === 'artifact';
