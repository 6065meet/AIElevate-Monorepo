import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { TypographySelectors } from '@/service-design-system/selectors/components/Typography'
import { List } from './List'

const listPlay = async ({
  canvasElement,
  args
}: {
  canvasElement: HTMLElement
  args: any
}) => {
  const canvas = within(canvasElement)
  const firstItem = canvas.getByText('First item')
  const list = firstItem.closest(args.kind === 'ordered' ? 'ol' : 'ul')

  await expect(list).toBeInTheDocument()
  await expect(list).toHaveAttribute(
    'data-testid',
    TypographySelectors.list.root
  )

  if (args.kind === 'ordered') {
    await expect(list).toHaveClass('list-decimal')
  } else {
    await expect(list).toHaveClass('list-disc')
  }

  await expect(list).toHaveClass('pl-5')

  if (args.testIdKey) {
    await expect(list).toHaveAttribute('data-testid-key', args.testIdKey)
  }
}

const meta: Meta<typeof List> = {
  component: List,
  argTypes: {
    kind: {
      control: { type: 'select' },
      options: ['unordered', 'ordered'],
      description: 'Semantic list type',
      table: {
        type: { summary: 'string' },
        defaultValue: { summary: 'unordered' }
      }
    },
    children: {
      control: false,
      description: 'List items',
      table: {
        type: { summary: 'ReactNode' }
      }
    },
    className: {
      control: 'text',
      description: 'Additional CSS classes',
      table: {
        type: { summary: 'string' }
      }
    },
    testIdKey: {
      control: 'text',
      description: 'Optional test id key override',
      table: {
        type: { summary: 'string' }
      }
    }
  }
}

export default meta
type Story = StoryObj<typeof List>

const defaultChildren = [
  <li key="first-item">First item</li>,
  <li key="second-item">Second item</li>,
  <li key="third-item">Third item</li>
]

export const Unordered: Story = {
  args: {
    children: defaultChildren
  },
  play: listPlay
}

export const Ordered: Story = {
  args: {
    kind: 'ordered',
    children: defaultChildren
  },
  play: listPlay
}

export const WithTestIdKey: Story = {
  args: {
    children: defaultChildren,
    testIdKey: 'example-list'
  },
  play: listPlay
}
