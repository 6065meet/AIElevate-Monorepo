import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { MetricValue } from './MetricValue'

const meta = {
  title: 'Current/typography/MetricValue',
  component: MetricValue,
  parameters: {
    layout: 'centered'
  },
  tags: ['autodocs'],
  argTypes: {
    size: {
      control: 'select',
      options: ['d2', 'd3']
    }
  }
} satisfies Meta<typeof MetricValue>

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {
  args: {
    children: '$247.00'
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const value = canvas.getByText(String(args.children))

    await expect(value).toBeInTheDocument()
    // A metric is data, not a heading
    await expect(value.tagName.toLowerCase()).toBe('span')
    // d2 default: 48px display style with stable digit widths
    await expect(value).toHaveClass('[font-size:var(--font-size-2xl)]')
    await expect(value).toHaveClass('font-bold')
    await expect(value).toHaveClass('tabular-nums')
  }
}

export const SmallD3: Story = {
  args: {
    children: '1,204',
    size: 'd3'
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const value = canvas.getByText(String(args.children))

    await expect(value).toBeInTheDocument()
    await expect(value).toHaveClass('[font-size:var(--font-size-xl)]')
  }
}

export const WithContext: Story = {
  args: {
    children: '$247.00'
  },
  render: args => (
    <div className="flex flex-col gap-1">
      <span className="text-sm text-token-base-text-50">Denied Amount</span>
      <MetricValue {...args} />
    </div>
  )
}
