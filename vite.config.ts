import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base so the built app also loads from a packaged (file/webview) origin.
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true },
});
