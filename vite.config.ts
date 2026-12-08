import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the built app also loads from a packaged (file/webview) origin.
  base: './',
  // Build-time switches (src/app/build-flags.ts). The combat tester shows on the title unless BELTBORN_COMBAT_TESTER=0.
  define: {
    __BELTBORN_COMBAT_TESTER__: JSON.stringify(process.env['BELTBORN_COMBAT_TESTER'] !== '0'),
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
