import type { Preview, ReactRenderer } from '@storybook/react-vite'
import '../src/index.css' // replace with the name of your tailwind css file
import { withThemeByClassName } from '@storybook/addon-themes'
const preview: Preview = {
  tags: ['autodocs'],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i
      }
    },
    deepControls: { enabled: true }
  },
  decorators: [
    withThemeByClassName<ReactRenderer>({
      themes: {
        light: 'light',
        dark: 'dark'
      },
      defaultTheme: 'light'
    })
  ]
}

export default preview
