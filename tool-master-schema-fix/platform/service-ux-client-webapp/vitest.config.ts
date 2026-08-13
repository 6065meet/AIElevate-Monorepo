import { configDefaults, defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config'

export default defineConfig(async configEnv =>
  mergeConfig(
    await viteConfig(configEnv),
    defineConfig({
      test: {
        environment: 'happy-dom',
        globals: true,
        setupFiles: ['./src/test/test-setup.ts'],
        server: {
          deps: {
            // zocker ships a CJS build that tries to require() @faker-js/faker,
            // which is ESM-only. Inlining both forces Vite to transform them so
            // the ESM import works correctly inside the test environment.
            inline: ['zocker', '@faker-js/faker']
          }
        },
        exclude: [
          ...configDefaults.exclude,
          'tests/e2e/**/*',
          'tests/perf/**/*',
          'libraries/design-system/**/*',
          'libraries/library-common-resources/**/*'
        ],
        coverage: {
          reporter: ['text', 'json', 'html', 'lcov'],
          exclude: [
            ...configDefaults.exclude,
            '*.config.js',
            '*.config.mjs',
            '*.config.mts',
            '*.config.json',
            '*.config.ts',
            '**/*.tsx',
            'src/test/**',
            'src/hooks/__tests__/**',
            'src/schemas/**',
            'src/types/**',
            'src/routes/**',
            'src/init/router/routeTree.gen.ts',
            'src/queries/usePlaceholderQuery.ts',
            'src/queries/useGetClaimEdiFileQuery.ts',
            'src/components/**/*',
            'fake/**/*',
            'libraries/design-system/**/*',
            'libraries/library-common-resources/**/*'
          ]
        }
      }
    })
  )
)
