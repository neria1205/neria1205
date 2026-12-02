// Builds the app as one self-contained page (no service worker) for embedded hosting.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  base: './',
  plugins: [react()],
  define: { 'import.meta.env.VITE_TARGET': JSON.stringify('artifact') },
  resolve: { alias: { 'virtual:pwa-register': fileURLToPath(new URL('./src/lib/pwa-register-stub.ts', import.meta.url)) } },
  build: {
    outDir: 'dist-artifact',
    assetsInlineLimit: 100_000_000,
    chunkSizeWarningLimit: 2000,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
