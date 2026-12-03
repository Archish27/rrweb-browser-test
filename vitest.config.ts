import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/test/**'],
      reporter: ['text', 'html', 'lcov'],
      // A little below current coverage, so it can only ratchet up.
      thresholds: { lines: 85, statements: 85, functions: 90, branches: 70 },
    },
  },
});
