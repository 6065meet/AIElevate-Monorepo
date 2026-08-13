import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { GridEmptyStateSelectors } from '@/service-design-system/selectors/components'
import { FilterAwareNoRowsOverlay, GridEmptyState } from './GridEmptyState'

export default {
  component: GridEmptyState,
  parameters: {
    docs: {
      description: {
        component:
          'Shared empty-state layout used by grid no-rows overlays: a centred message with an optional subtitle hint. FilterAwareNoRowsOverlay wraps it for AG Grid and appends the "Try adjusting your search or filters" hint when filters are active.'
      }
    }
  },
  argTypes: {
    message: { control: 'text' },
    subtitle: { control: 'text' }
  },
  decorators: [
    Story => (
      <div className="h-48">
        <Story />
      </div>
    )
  ]
} satisfies Meta<typeof GridEmptyState>

type Story = StoryObj<typeof GridEmptyState>

const play: Story['play'] = async ({ canvasElement }) => {
  const canvas = within(canvasElement)
  expect(
    canvas.getByTestId(GridEmptyStateSelectors.container)
  ).toBeInTheDocument()
  expect(
    canvas.getByTestId(GridEmptyStateSelectors.message)
  ).toBeInTheDocument()
}

export const Default: Story = {
  args: {
    message: 'No claims found'
  },
  play
}

export const WithSubtitle: Story = {
  args: {
    message: 'No claims found',
    subtitle: 'Try adjusting your search or filters'
  },
  play: async context => {
    await play?.(context)
    const canvas = within(context.canvasElement)
    expect(
      canvas.getByTestId(GridEmptyStateSelectors.subtitle)
    ).toHaveTextContent('Try adjusting your search or filters')
  }
}

export const FilterAwareWithActiveFilters: Story = {
  render: () => <FilterAwareNoRowsOverlay hasActiveFilters />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      canvas.getByTestId(GridEmptyStateSelectors.message)
    ).toHaveTextContent('No data')
    expect(
      canvas.getByTestId(GridEmptyStateSelectors.subtitle)
    ).toHaveTextContent('Try adjusting your search or filters')
  }
}
