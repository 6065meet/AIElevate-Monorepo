import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { DefaultErrorSelectors } from '@/service-design-system/selectors/components'
import { DefaultError } from './DefaultError'

export default {
  component: DefaultError,
  parameters: {
    docs: {
      description: {
        component:
          'Default error state used by the platform Loader and QueryLoader: an error alert with a user-friendly message and (optionally, via showDetails) a collapsible technical-details block.'
      }
    }
  },
  argTypes: {
    title: { control: 'text' },
    description: { control: 'text' },
    showDetails: { control: 'boolean' }
  }
} satisfies Meta<typeof DefaultError>

type Story = StoryObj<typeof DefaultError>

const play: Story['play'] = async ({ canvasElement }) => {
  const canvas = within(canvasElement)
  expect(
    canvas.getByTestId(DefaultErrorSelectors.container)
  ).toBeInTheDocument()
  expect(canvas.getByTestId(DefaultErrorSelectors.alert)).toHaveTextContent(
    'Error loading data'
  )
}

export const Default: Story = {
  args: {
    error: new Error('Request failed with status 500')
  },
  play
}

export const WithDetails: Story = {
  args: {
    error: new Error('Request failed with status 500'),
    showDetails: true
  },
  play
}
