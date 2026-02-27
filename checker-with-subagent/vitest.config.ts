import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['engine/__tests__/**/*.test.ts'],
    globals: true,
    testTimeout: 30000,
  },
  resolve: {
    alias: {
      '@engine': '/engine',
    },
  },
});
