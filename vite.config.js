import { defineConfig } from 'vite';

// Relative base: the build works locally and under any GitHub Pages sub-path
// (e.g. https://<user>.github.io/vokabeltest/). Override with BASE_PATH if needed.
export default defineConfig({
  base: process.env.BASE_PATH ?? './',
  build: { outDir: 'dist', target: 'es2022', assetsInlineLimit: 0 },
  test: {
    include: ['tests/unit/**/*.test.js', 'tests/integration/**/*.test.js'],
    environment: 'node',
  },
});
