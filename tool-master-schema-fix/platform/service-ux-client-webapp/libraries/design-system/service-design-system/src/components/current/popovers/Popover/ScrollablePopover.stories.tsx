import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { Button } from '@/service-design-system/index'
import { PopoverTrigger, ScrollablePopover } from './Popover'

const MANY_ITEMS = Array.from({ length: 30 }, (_, i) => `Item ${i + 1}`)

export default {
  component: ScrollablePopover,
  parameters: {
    docs: {
      description: {
        component:
          'A height-constrained, scrollable popover that correctly respects the viewport-based `max-height` set by React Aria. Use instead of manually composing `Popover` + `PopoverDialog` with overflow/flex classes.'
      }
    }
  }
} satisfies Meta<typeof ScrollablePopover>

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const openPopover = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement)
  const button = canvas.getByRole('button')
  await userEvent.click(button)
  await waitFor(() => {
    expect(
      within(document.body).getByTestId('scrollable-popover-content')
    ).toBeVisible()
  })
  return { canvas, button }
}

// ---------------------------------------------------------------------------
// Stories
// ---------------------------------------------------------------------------

export const Basic: StoryObj<typeof ScrollablePopover> = {
  name: 'Basic — opens and closes',
  render: () => (
    <div className="flex h-screen items-center justify-center">
      <PopoverTrigger>
        <Button>Open popover</Button>
        <ScrollablePopover>
          <div
            data-testid="scrollable-popover-content"
            className="flex flex-col gap-2"
          >
            <p className="font-medium">Popover content</p>
            <p className="text-sm text-muted-foreground">
              This popover scrolls when content overflows.
            </p>
          </div>
        </ScrollablePopover>
      </PopoverTrigger>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = canvas.getByRole('button')

    // Initially closed
    expect(
      within(document.body).queryByTestId('scrollable-popover-content')
    ).toBeNull()

    // Open
    await userEvent.click(button)
    await waitFor(() => {
      expect(
        within(document.body).getByTestId('scrollable-popover-content')
      ).toBeVisible()
    })

    // Close
    await userEvent.click(button)
    await waitFor(() => {
      expect(
        within(document.body).queryByTestId('scrollable-popover-content')
      ).toBeNull()
    })
  }
}

export const WithManyItems: StoryObj<typeof ScrollablePopover> = {
  name: 'Scrollable — many items',
  parameters: {
    docs: {
      description: {
        story:
          'Content taller than the available viewport height becomes scrollable inside the popover, and the popover background correctly clips to its constrained height.'
      }
    }
  },
  render: () => (
    <div className="flex h-screen items-center justify-center">
      <PopoverTrigger>
        <Button>Open long list</Button>
        <ScrollablePopover>
          <div
            data-testid="scrollable-popover-content"
            className="flex flex-col gap-1"
          >
            {MANY_ITEMS.map(item => (
              <div key={item} className="py-1 text-sm">
                {item}
              </div>
            ))}
          </div>
        </ScrollablePopover>
      </PopoverTrigger>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const { button } = await openPopover(canvasElement)
    const content = within(document.body).getByTestId(
      'scrollable-popover-content'
    )
    // First and last items exist in DOM
    expect(within(document.body).getByText('Item 1')).toBeDefined()
    expect(within(document.body).getByText('Item 30')).toBeDefined()

    // Close
    await userEvent.click(button)
    await waitFor(() => expect(content).not.toBeVisible())
  }
}

export const WithScrollClassName: StoryObj<typeof ScrollablePopover> = {
  name: 'With scrollClassName — fixed height cap',
  parameters: {
    docs: {
      description: {
        story:
          'Pass `scrollClassName="max-h-[200px]"` to cap the scrollable area at a fixed height independent of the viewport, useful when the trigger is near the top of a tall page.'
      }
    }
  },
  render: () => (
    <div className="flex h-screen items-center justify-center">
      <PopoverTrigger>
        <Button>Open capped popover</Button>
        <ScrollablePopover scrollClassName="max-h-[200px]">
          <div
            data-testid="scrollable-popover-content"
            className="flex flex-col gap-1"
          >
            {MANY_ITEMS.map(item => (
              <div key={item} className="py-1 text-sm">
                {item}
              </div>
            ))}
          </div>
        </ScrollablePopover>
      </PopoverTrigger>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await openPopover(canvasElement)
    expect(within(document.body).getByText('Item 1')).toBeDefined()
  }
}

export const NearBottomOfViewport: StoryObj<typeof ScrollablePopover> = {
  name: 'Near bottom of viewport — height constrained by available space',
  parameters: {
    docs: {
      description: {
        story:
          'When the trigger is near the bottom of the viewport, the popover opens upward and its scrollable area is constrained to the available space above the trigger. This is the primary bug scenario fixed by `ScrollablePopover`.'
      }
    }
  },
  render: () => (
    <div className="flex h-screen items-end justify-center pb-4">
      <PopoverTrigger>
        <Button>Open near bottom</Button>
        <ScrollablePopover>
          <div
            data-testid="scrollable-popover-content"
            className="flex flex-col gap-1"
          >
            {MANY_ITEMS.map(item => (
              <div key={item} className="py-1 text-sm">
                {item}
              </div>
            ))}
          </div>
        </ScrollablePopover>
      </PopoverTrigger>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const { button } = await openPopover(canvasElement)
    expect(within(document.body).getByText('Item 1')).toBeDefined()

    await userEvent.click(button)
    await waitFor(() => {
      expect(
        within(document.body).queryByTestId('scrollable-popover-content')
      ).toBeNull()
    })
  }
}
