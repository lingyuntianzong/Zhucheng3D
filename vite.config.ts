import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    open: false,
    watch: {
      // GIS raw cache + verification screenshots are large, gitignored and must not crash the watcher
      ignored: ['**/scripts/cache/**', '**/dist/**', '**/refs/**'],
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
  },
});
