import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { DefaultLoadingSelectors } from '@/service-design-system/selectors/components'
import { DefaultLoading } from './DefaultLoading'

export default {
  component: DefaultLoading,
  parameters: {
    docs: {
      description: {
        component:
          'Default loading state used by the platform Loader and QueryLoader: a centered loading animation with a translatable label (defaultLoading translations).'
      }
    }
  },
  argTypes: {
    label: { control: 'text' }
  }
} satisfies Meta<typeof DefaultLoading>

type Story = StoryObj<typeof DefaultLoading>

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      canvas.getByTestId(DefaultLoadingSelectors.container)
    ).toBeInTheDocument()
    expect(canvas.getByTestId(DefaultLoadingSelectors.label)).toHaveTextContent(
      'Loading…'
    )
  }
}
