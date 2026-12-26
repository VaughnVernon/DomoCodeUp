import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // The actor runtime logs a good deal. Show it only for a test that fails.
    silent: 'passed-only',
  },
})
