import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { NoDataCardSelectors } from '@/service-design-system/selectors/components'
import { NoDataCard } from './NoDataCard'

export default {
  component: NoDataCard,
  parameters: {
    docs: {
      description: {
        component:
          'Card-sized empty state for "no data to display yet". Title and message default to the noDataCard design-system translations.'
      }
    }
  },
  argTypes: {
    cardTitle: { control: 'text' },
    message: { control: 'text' }
  }
} satisfies Meta<typeof NoDataCard>

type Story = StoryObj<typeof NoDataCard>

const play: Story['play'] = async ({ canvasElement }) => {
  const canvas = within(canvasElement)
  expect(canvas.getByTestId(NoDataCardSelectors.container)).toBeInTheDocument()
  expect(canvas.getByTestId(NoDataCardSelectors.title)).toHaveTextContent(
    'No data to display'
  )
}

export const Default: Story = {
  play
}
