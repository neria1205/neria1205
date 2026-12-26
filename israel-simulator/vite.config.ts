/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { cspPlugin } from './vite.csp'

export default defineConfig({
  plugins: [react(), tailwindcss(), cspPlugin()],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: { output: { manualChunks(id: string) {
      // Phase 4: long-lived vendor chunks load in parallel and stay cached across game updates
      if (!id.includes('node_modules')) return undefined
      if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'vendor-react'
      if (/node_modules\/zod\//.test(id)) return 'vendor-zod'
      if (/node_modules\/lucide-react\//.test(id)) return 'vendor-icons'
      return undefined
    } } },
  },
  test: { environment: 'jsdom', include: ['tests/**/*.test.ts'] },
})
