import type { Plugin } from 'vite'

/** Content-Security-Policy for production builds. connect-src is limited to the app itself and the two optional AI API hosts (Claude, Gemini) (the player's own key is only ever sent there).
 *  script-src keeps 'unsafe-inline' because the single-file build inlines its bundle and hosted previews inject small runtime scripts; the real XSS defence is
 *  that no code path uses innerHTML / dangerouslySetInnerHTML (tests/phaseB910.test.ts enforces it). */
export const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self' https://api.anthropic.com https://generativelanguage.googleapis.com",
  "worker-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
  "frame-src 'none'",
].join('; ')

export const cspPlugin = (): Plugin => ({
  name: 'csp-meta', apply: 'build',
  transformIndexHtml: { order: 'post', handler: html => html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`) },
})
