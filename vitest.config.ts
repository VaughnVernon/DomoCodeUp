import { defineConfig } from 'vitest/config'

// `reference/` is a project of its own, with its own tests.
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } })
