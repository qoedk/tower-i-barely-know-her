import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['tests/unit/**/*.test.ts'], environment: 'node' } },
      { test: { name: 'sim', include: ['tests/sim/**/*.test.ts'], environment: 'node' } },
    ],
  },
});
