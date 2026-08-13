import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { DividerSelectors } from '@/service-design-system/selectors/components/Divider'
import { Divider } from './Divider'

const meta: Meta<typeof Divider> = {
  component: Divider,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'A layout primitive for visual separation. Supports horizontal and vertical orientations with semantic separator markup.'
      }
    }
  },
  args: {
    variant: 'muted'
  },
  argTypes: {
    orientation: {
      control: 'inline-radio',
      options: ['horizontal', 'vertical']
    },
    variant: {
      control: 'inline-radio',
      options: ['muted']
    }
  }
}

export default meta

type Story = StoryObj<typeof Divider>

export const Horizontal: Story = {
  render: args => (
    <div className="w-full max-w-xl">
      <Divider {...args} testId={DividerSelectors.root} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const divider = canvas.getByTestId(DividerSelectors.root)

    expect(divider).toBeVisible()
    expect(divider).toHaveAttribute('role', 'separator')
    expect(divider).toHaveAttribute('aria-orientation', 'horizontal')
    expect(divider).toHaveAttribute('data-variant', 'muted')
    expect(divider).toHaveClass('h-px')
    expect(divider).toHaveClass('w-full')
    expect(divider).toHaveClass('bg-[var(--tokens-base-border)]')
  }
}

export const Vertical: Story = {
  args: {
    orientation: 'vertical'
  },
  render: args => (
    <div className="flex h-24 items-stretch">
      <Divider {...args} testId={DividerSelectors.root} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const divider = canvas.getByTestId(DividerSelectors.root)

    expect(divider).toBeVisible()
    expect(divider).toHaveAttribute('role', 'separator')
    expect(divider).toHaveAttribute('aria-orientation', 'vertical')
    expect(divider).toHaveAttribute('data-variant', 'muted')
    expect(divider).toHaveClass('h-full')
    expect(divider).toHaveClass('w-px')
    expect(divider).toHaveClass('self-stretch')
  }
}
