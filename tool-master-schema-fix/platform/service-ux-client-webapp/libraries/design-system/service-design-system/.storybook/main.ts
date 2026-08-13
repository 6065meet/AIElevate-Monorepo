import type { StorybookConfig } from '@storybook/react-vite'

const isStorybookTestRun =
  process.env.STORYBOOK_TEST === 'true' || process.env.VITEST === 'true'

const baselineOptimizedDeps = ['react/jsx-runtime', 'react/jsx-dev-runtime']

const testOnlyOptimizedDeps = [
  'react',
  'react-dom',
  'react-dom/client',
  'use-sync-external-store/shim',
  'use-sync-external-store/shim/index.js',
  'use-sync-external-store/shim/with-selector',
  'react-aria-components',
  'recharts',
  '@internationalized/date',
  '@radix-ui/react-accordion',
  '@radix-ui/react-avatar',
  'class-variance-authority',
  'clsx',
  'tailwind-merge',
  'tailwindcss/defaultTheme',
  'tailwindcss-animate'
]

const addons: StorybookConfig['addons'] = [
  '@storybook/addon-docs',
  '@storybook/addon-vitest',
  '@storybook/addon-themes'
]

if (!isStorybookTestRun) {
  addons.push('@chromatic-com/storybook', '@storybook/addon-styling-webpack')
}

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  addons,
  framework: {
    name: '@storybook/react-vite',
    options: {}
  },
  async viteFinal(config, { configType }) {
    const { mergeConfig } = await import('vite')
    const { default: svgr } = await import('vite-plugin-svgr')

    return mergeConfig(config, {
      resolve: {
        tsconfigPaths: true
      },
      plugins: [svgr()],
      optimizeDeps: {
        include: isStorybookTestRun
          ? [...baselineOptimizedDeps, ...testOnlyOptimizedDeps]
          : baselineOptimizedDeps
      }
    })
  }
}
export default config
