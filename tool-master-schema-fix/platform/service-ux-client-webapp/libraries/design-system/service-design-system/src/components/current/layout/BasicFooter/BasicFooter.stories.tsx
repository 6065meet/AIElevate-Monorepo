import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, fn, within } from 'storybook/test'
import { getComponentName } from '@/service-design-system/lib/namespacing'
import { BasicFooter, type BasicFooterProps } from './BasicFooter'

const COMPONENT_NAME = 'BasicFooter'
export default {
  //title: 'Design System/BasicFooter',
  component: BasicFooter,
  render: args => (
    <div>
      <main className="flex flex-col gap-4 p-4 bg-background text-foreground">
        <h1 className="h1">{getComponentName(COMPONENT_NAME, true)}</h1>
        <p>
          If there is content specified for left, center, or right, you should
          see a border below followed by the footer content.
        </p>
      </main>
      <BasicFooter {...args} />
    </div>
  ),
  argTypes: {
    left: {
      control: {
        type: 'text'
      },
      description: 'The content to display on the left side.'
    },
    center: {
      control: {
        type: 'text'
      },
      description: 'The content to display in the center.'
    },
    right: {
      control: {
        type: 'text'
      },
      description: 'The content to display on the right side.'
    },
    isBackgroundTransparent: {
      control: 'select',
      options: [undefined, true, false],
      description: 'Whether the background should be transparent or not.'
    }
  },
  parameters: {
    actions: {
      handles: []
    }
  },
  decorators: [withActions]
} satisfies Meta<typeof BasicFooter>

const normalizeWhitespace = (text?: string) => text?.replace(/\s+/g, ' ').trim()
const noObjects = (text?: string) => {
  return text === '[object Object]' ? '' : text
}
/*
 * See https://storybook.js.org/docs/writing-stories/play-function#working-with-the-canvas
 * to learn more about using the canvasElement to query the DOM
 */
const play = async ({
  args,
  canvasElement
}: {
  args: BasicFooterProps
  canvasElement: HTMLElement
}) => {
  if (!canvasElement) {
    throw new Error('Canvas element not found')
  }
  const left = noObjects(normalizeWhitespace(args.left?.toString()))
  const center = noObjects(normalizeWhitespace(args.center?.toString()))
  const right = noObjects(normalizeWhitespace(args.right?.toString()))
  if (left) {
    expect(within(canvasElement).getByText(left)).toBeTruthy()
  }
  if (center) {
    expect(within(canvasElement).getByText(center)).toBeTruthy()
  }
  if (right) {
    expect(within(canvasElement).getByText(right)).toBeTruthy()
  }
  if (!left && !center && !right) {
    //we shouldn't find the footer element at all
    expect(within(canvasElement).queryByRole('contentinfo')).toBe(null)
  } else {
    expect(within(canvasElement).getByRole('contentinfo')).toBeTruthy()
  }
}

// Type is wrapped over the StoryType

type Story = StoryObj<typeof BasicFooter>

export const Default: Story = {
  args: {
    left: 'Some content for the left',
    center: 'Content for the center',
    right: 'And some content for the right'
  },
  play
}
export const NoContent: Story = {
  args: {},
  play
}

export const LeftOnly: Story = {
  args: {
    left: 'Some content for the left'
  },
  play
}
export const RightOnly: Story = {
  args: {
    right: 'Some content for the right'
  },
  play
}

export const CenterOnly: Story = {
  args: {
    center: 'Some content for the center'
  },
  play
}

export const LeftAndRightOnly: Story = {
  args: {
    left: 'Some content for the left',
    right: 'Some content for the right'
  },
  play
}

export const TransparentBackground: Story = {
  args: {
    left: 'Some content for the left',
    right: 'Some content for the right',
    isBackgroundTransparent: true
  },
  play
}
export const WithLinksAndTransparentBackground: Story = {
  args: {
    isBackgroundTransparent: true,
    left: `© ${new Date().getFullYear()} Ailevate. All Rights Reserved.`,
    right: (
      <>
        <a href="https://example.com/1" target="_blank" rel="noreferrer">
          Get Support
        </a>
        <a href="https://example.com/2" target="_blank" rel="noreferrer">
          View Documentation
        </a>
        <a href="https://example.com/3" target="_blank" rel="noreferrer">
          Visit Ailevate
        </a>
      </>
    )
  },
  play
}
