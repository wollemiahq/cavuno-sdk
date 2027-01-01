import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    exclude: ['dist/**', 'node_modules/**'],
    // Files take turns in shared workers instead of one fresh worker each:
    // the suite is dependency-free and passes in shuffled order on one
    // worker, and start-up was two thirds of its wall time.
    isolate: false,
  },
});
