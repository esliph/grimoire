import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // One ephemeral database per file: per-process isolation avoids name collision.
    pool: 'forks',
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
