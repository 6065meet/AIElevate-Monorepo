import typography from '@tailwindcss/typography'
import type { Config } from 'tailwindcss'
import tailwindConfig from './libraries/design-system/service-design-system/tailwind.config.mts'

const config = {
  presets: [tailwindConfig],
  content: [
    './src/**/*.{js,ts,tsx}',
    './src-onboarding/**/*.{ts,tsx}',
    './libraries/design-system/service-design-system/src/**/*.{js,ts,jsx,tsx,mdx}'
  ],
  plugins: [typography]
} satisfies Partial<Config>

export default config
