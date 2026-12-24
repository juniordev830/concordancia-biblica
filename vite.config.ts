import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  esbuild: { legalComments: 'eof' },
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
  preview: { proxy: { '/api': 'http://127.0.0.1:8000' } },
});
