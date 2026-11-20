import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // Las pruebas de integración con PostgreSQL comparten la base: una a la vez.
    fileParallelism: false,
  },
})
