import { defineConfig } from 'vite';

const target = process.env.API_PROXY_TARGET || 'http://127.0.0.1:3000';

export default defineConfig({
  build: { rollupOptions: { output: { manualChunks: { charts: ['recharts'] } } } },
  esbuild: { jsx: 'automatic' },
  server: { proxy: { '/api': target, '/health': target, '/ready': target } },
});
