import { tailwindConfig } from '@ailevate/design-system'
import typography from '@tailwindcss/typography'
import type { Config } from 'tailwindcss'

const config = {
  presets: [tailwindConfig],
  content: [
    './src/**/*.{js,ts,tsx}',
    './node_modules/@ailevate/design-system/src/**/*.{js,ts,jsx,tsx,mdx}'
  ],
  plugins: [typography]
} satisfies Partial<Config>

export default config
