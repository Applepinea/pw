import { defineConfig } from 'vite';

export default defineConfig({
  // Relative base: the same build works on GitHub Pages sub-paths and on a custom domain.
  base: './',
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 900,
  },
});
