import type { Meta, StoryObj } from '@storybook/react-vite'
import { MetricTile } from './MetricTile'
import { MetricTileList } from './MetricTileList'

const meta = {
  title: 'Components/Current/Tiles/MetricTileList',
  component: MetricTileList,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Responsive grid wrapper for MetricTile cards. Defaults to 1 column on mobile, 2 on md, and 3 on lg with a token-based 1rem gap.'
      }
    }
  },
  tags: ['autodocs'],
  args: {
    columns: 1,
    mdColumns: 2,
    lgColumns: 3,
    gap: 'var(--spacing-double-16,1rem)'
  },
  argTypes: {
    columns: {
      control: { type: 'select' },
      options: [1, 2, 3, 4, 5, 6]
    },
    mdColumns: {
      control: { type: 'select' },
      options: [1, 2, 3, 4, 5, 6]
    },
    lgColumns: {
      control: { type: 'select' },
      options: [1, 2, 3, 4, 5, 6]
    },
    gap: {
      control: { type: 'text' },
      description: 'CSS gap value applied to the grid container.'
    },
    children: {
      control: false
    }
  }
} satisfies Meta<typeof MetricTileList>

export default meta
type Story = StoryObj<typeof meta>

const sampleTiles = (
  <>
    <MetricTile variant="default" term="Total Claims" value="1,284" />
    <MetricTile variant="success" term="Approval Rate" value="96.2%" />
    <MetricTile variant="error" term="Denials" value="48" />
    <MetricTile variant="default" term="Avg Turnaround" value="2.3 days" />
    <MetricTile variant="success" term="Clean Claims" value="1,116" />
    <MetricTile variant="error" term="Appeals Needed" value="19" />
  </>
)

export const DefaultResponsive: Story = {
  render: args => (
    <div className="w-full max-w-[54rem]">
      <MetricTileList {...args}>{sampleTiles}</MetricTileList>
    </div>
  )
}

export const CustomColumns: Story = {
  args: {
    columns: 2,
    mdColumns: 3,
    lgColumns: 4
  },
  render: args => (
    <div className="w-full max-w-[64rem]">
      <MetricTileList {...args}>{sampleTiles}</MetricTileList>
    </div>
  )
}
