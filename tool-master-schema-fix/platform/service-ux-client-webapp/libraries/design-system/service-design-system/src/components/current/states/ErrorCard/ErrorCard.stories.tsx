import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { ErrorCardSelectors } from '@/service-design-system/selectors/components'
import { ErrorCard } from './ErrorCard'

export default {
  component: ErrorCard,
  parameters: {
    docs: {
      description: {
        component:
          'Card-sized error state. Clicking the title copies the error details (message, stack, cause) to the clipboard. Title and message default to the errorCard design-system translations.'
      }
    }
  },
  argTypes: {
    cardTitle: { control: 'text' },
    message: { control: 'text' }
  }
} satisfies Meta<typeof ErrorCard>

type Story = StoryObj<typeof ErrorCard>

const play: Story['play'] = async ({ canvasElement }) => {
  const canvas = within(canvasElement)
  const container = canvas.getByTestId(ErrorCardSelectors.container)
  expect(container).toBeInTheDocument()
  expect(canvas.getByTestId(ErrorCardSelectors.title)).toHaveTextContent(
    'Loading Error'
  )
  expect(canvas.getByTestId(ErrorCardSelectors.message)).toBeInTheDocument()
}

export const Default: Story = {
  args: {
    error: new Error('Something exploded while loading the widget data')
  },
  play
}
