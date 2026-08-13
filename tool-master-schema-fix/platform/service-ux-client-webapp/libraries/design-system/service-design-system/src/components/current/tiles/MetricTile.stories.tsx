import type { Meta, StoryObj } from '@storybook/react-vite'
import { MetricTile, MetricTileTerm, MetricTileValue } from './MetricTile'
import { MetricTileList } from './MetricTileList'

const meta = {
  title: 'Components/Current/Tiles/MetricTile',
  component: MetricTile,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'MetricTile displays a term-value pair with variant-aware value styling. It supports both convenience props (`term`, `value`) and a composable slot API via MetricTileTerm and MetricTileValue.'
      }
    }
  },
  tags: ['autodocs'],
  args: {
    variant: 'default',
    term: 'Term',
    value: 'Value'
  },
  argTypes: {
    variant: {
      control: { type: 'select' },
      options: ['default', 'error', 'success'],
      description: 'Visual variant that controls MetricTileValue color.'
    },
    term: {
      control: { type: 'text' },
      description:
        'Convenience term content rendered when no MetricTileTerm slot is provided.'
    },
    value: {
      control: { type: 'text' },
      description:
        'Convenience value content rendered when no MetricTileValue slot is provided.'
    },
    children: {
      control: false,
      description:
        'Composable slots. MetricTileTerm and MetricTileValue take precedence over convenience props.'
    }
  }
} satisfies Meta<typeof MetricTile>

export default meta
type Story = StoryObj<typeof meta>

export const AllVariants: Story = {
  render: () => (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      <MetricTile variant="default" term="Default" value="42" />
      <MetricTile variant="error" term="Error" value="3" />
      <MetricTile variant="success" term="Success" value="98%" />
    </div>
  )
}

export const ComposableSlotsWithJsx: Story = {
  render: () => (
    <MetricTile variant="success">
      <MetricTileTerm>
        <span>
          Monthly <strong>Revenue</strong>
        </span>
      </MetricTileTerm>
      <MetricTileValue>
        <span>+12.4%</span>
      </MetricTileValue>
    </MetricTile>
  )
}

export const SlotPrecedenceOverProps: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'When both convenience props and slot children are supplied, explicit slot children win for whichever slot is provided.'
      }
    }
  },
  render: () => (
    <MetricTile term="Term from props" value="Value from props" variant="error">
      <MetricTileTerm>Term from slot</MetricTileTerm>
      <MetricTileValue>Value from slot</MetricTileValue>
    </MetricTile>
  )
}

export const InResponsiveList: Story = {
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        story:
          'MetricTile can be composed inside MetricTileList for responsive 1/2/3 column layouts with token-based spacing.'
      }
    }
  },
  render: () => (
    <div className="w-full max-w-[54rem]">
      <MetricTileList>
        <MetricTile variant="default" term="Total Claims" value="1,284" />
        <MetricTile variant="success" term="Approval Rate" value="96.2%" />
        <MetricTile variant="error" term="Denials" value="48" />
        <MetricTile variant="default" term="Avg Turnaround" value="2.3 days" />
        <MetricTile variant="success" term="Clean Claims" value="1,116" />
        <MetricTile variant="error" term="Appeals Needed" value="19" />
      </MetricTileList>
    </div>
  )
}
