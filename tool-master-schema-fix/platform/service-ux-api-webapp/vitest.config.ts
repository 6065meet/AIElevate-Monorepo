import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { configDefaults, defineConfig } from 'vitest/config'

const rootDir = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      '@/src': path.resolve(rootDir, './src'),
      '@/library-common-resources': path.resolve(
        rootDir,
        '../library-nodejs-common/library-common-resources/src'
      ),
      '@/library-common-metrics': path.resolve(
        rootDir,
        '../library-nodejs-common/library-common-metrics/src'
      )
    }
  },
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['./src/__tests__/setup.ts'],
    include: ['**/__tests__/**/*.test.ts'],
    exclude: [...configDefaults.exclude, '**/*.skip.test.ts'],
    coverage: {
      reporter: ['text', 'json', 'html', 'lcov']
    },
    clearMocks: true,
    restoreMocks: true,
    server: {
      deps: {
        inline: ['zocker', '@faker-js/faker', 'uuid']
      }
    }
  }
})
