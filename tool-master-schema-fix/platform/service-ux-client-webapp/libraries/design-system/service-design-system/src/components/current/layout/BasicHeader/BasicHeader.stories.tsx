import type { Meta, StoryObj } from '@storybook/react-vite'
import { withActions } from 'storybook/actions/decorator'
import { expect, fn, within } from 'storybook/test'
import { getComponentName } from '@/service-design-system/lib/namespacing'
import { BasicHeader, type BasicHeaderProps } from './BasicHeader'

const COMPONENT_NAME = 'BasicHeader'
export default {
  //title: 'Design System/BasicHeader',
  component: BasicHeader,
  render: args => (
    <div className="outline-dashed outline-2 outline-accent-foreground">
      <BasicHeader {...args} />
      <main className="flex flex-col gap-4 p-4 bg-background text-foreground">
        <h1 className="h1">{getComponentName(COMPONENT_NAME, true)}</h1>
        <p>
          If there is content specified for left, center, or right, you should
          see a border above followed by the header content.
        </p>
      </main>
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
} satisfies Meta<typeof BasicHeader>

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
  args: BasicHeaderProps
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
    //we shouldn't find the header element at all
    expect(within(canvasElement).queryByRole('banner')).toBe(null)
  } else {
    expect(within(canvasElement).getByRole('banner')).toBeTruthy()
  }
}

// Type is wrapped over the StoryType

type Story = StoryObj<typeof BasicHeader>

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

/**
 * Regression: slots are flex items — without min-w-0 each is floored at its
 * content's min-content width, so slot content that doesn't fit widens the
 * whole header past its container (a page-level horizontal scrollbar)
 * instead of being constrained. That also starves any width-aware content
 * inside (CollapsibleBreadcrumbs, consumer fit-detection) of the squeeze it
 * relies on to adapt.
 */
export const SlotsSqueezeInsteadOfOverflowing: Story = {
  render: args => (
    <div style={{ width: 320 }} data-testid="constrained-parent">
      <BasicHeader {...args} />
    </div>
  ),
  args: {
    left: (
      <div
        data-testid="wide-slot-content"
        className="max-w-full overflow-hidden whitespace-nowrap"
      >
        This content is far wider than the 320px the header is allowed
      </div>
    ),
    right: 'right'
  },
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement)
    const parent = canvas.getByTestId('constrained-parent')
    const header = parent.querySelector('header')
    if (!header) {
      throw new Error('BasicHeader did not render a <header> element')
    }
    // The header must respect its container...
    expect(header.getBoundingClientRect().width).toBeLessThanOrEqual(320)
    // ...by squeezing the slot content (which then clips), not by growing:
    const content = canvas.getByTestId('wide-slot-content')
    expect(content.getBoundingClientRect().width).toBeLessThan(320)
    expect(content.scrollWidth).toBeGreaterThan(content.clientWidth + 1)
  }
}
