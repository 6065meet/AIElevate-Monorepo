import path from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@/library-common-resources': path.resolve(
        __dirname,
        '../library-nodejs-common/library-common-resources/src'
      ),
      '@/library-common-metrics': path.resolve(
        __dirname,
        '../library-nodejs-common/library-common-metrics/src'
      ),
      '@/src': path.resolve(__dirname, './src')
    }
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['**/__tests__/**/*.test.ts'],
    setupFiles: ['src/__tests__/setup.ts'],
    coverage: {
      reporter: ['text', 'json', 'html', 'lcov']
    },
    clearMocks: true,
    restoreMocks: true
  }
})
