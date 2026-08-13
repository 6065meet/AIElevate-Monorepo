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
        exclude: [
          ...configDefaults.exclude,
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
