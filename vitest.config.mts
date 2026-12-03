import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    exclude: ['ios', 'android', '.expo', 'dist', 'node_modules'],
  },
})
