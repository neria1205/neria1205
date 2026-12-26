import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { cspPlugin } from './vite.csp'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { fileURLToPath } from 'node:url'

const single = fileURLToPath(new URL('./src/engine/tickClient.single.ts', import.meta.url))
/** Works inside sandboxed previews (e.g. Gemini canvas, srcdoc iframes): no extra files, no web worker, no external fonts or requests. */
const standalone = (): Plugin => ({
  name: 'standalone-html', enforce: 'pre',
  resolveId(id, importer) { if (/(^|\/)tickClient$/.test(id) && importer && !importer.endsWith('tickClient.single.ts')) return single; return null },
  transformIndexHtml: { order: 'pre', handler: (html) => html.replace(/\s*<link[^>]+(fonts\.googleapis|fonts\.gstatic)[^>]*>/g, '') },
})

/** One self-contained HTML file (all JS/CSS inlined, relative base). Build: npm run build:single */
export default defineConfig({
  base: './',
  plugins: [standalone(), react(), tailwindcss(), viteSingleFile(), cspPlugin()],
  build: { outDir: 'dist-single', emptyOutDir: true, chunkSizeWarningLimit: 4000 },
})
