import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { PopoverButtonSelectors } from '@/service-design-system/selectors/components'
import { PopoverButton } from './PopoverButton'

const meta = {
  title: 'Components/Buttons/PopoverButton',
  component: PopoverButton,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A focusable button that opens a design-system Popover on press. Unlike `TooltipButton`, it works on touch, can hold rich or interactive content, manages focus, and dismisses on Escape or outside click — at the cost of an explicit press. Defaults to a small info icon; pass `children` to override it.'
      }
    }
  },
  args: {
    'aria-label': 'About this metric',
    content: 'Net revenue after contractual adjustments and denials.'
  },
  argTypes: {
    content: { description: 'Content rendered inside the popover dialog.' },
    popoverPlacement: {
      options: [undefined, 'top', 'bottom', 'start', 'end'],
      control: { type: 'inline-radio' }
    }
  },
  tags: ['autodocs']
} satisfies Meta<typeof PopoverButton>

export default meta
type Story = StoryObj<typeof meta>

/**
 * The default info-icon trigger opens a popover on press and closes on Escape.
 */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    const trigger = canvas.getByRole('button', {
      name: args['aria-label'] as string
    })
    await expect(trigger.querySelector('svg')).not.toBeNull()
    // Ships with an explicit, overridable default test id.
    await expect(trigger).toHaveAttribute(
      'data-testid',
      PopoverButtonSelectors.trigger
    )

    // Opens on press.
    await userEvent.click(trigger)
    await waitFor(() =>
      expect(body.getByRole('dialog')).toHaveTextContent(args.content as string)
    )

    // Closes on Escape.
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
  }
}

/**
 * Popovers can hold interactive content (links, buttons) — something a tooltip
 * cannot. Custom `children` replace the default icon.
 */
export const RichContent: Story = {
  args: {
    'aria-label': 'Learn more',
    children: 'Learn more',
    variant: 'link',
    content: (
      <div className="flex flex-col gap-2">
        <p>Denials are grouped by CARC code.</p>
        <a className="text-primary underline" href="#docs">
          Read the documentation
        </a>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    await userEvent.click(canvas.getByRole('button', { name: 'Learn more' }))
    await waitFor(() =>
      expect(
        body.getByRole('link', { name: 'Read the documentation' })
      ).toBeVisible()
    )
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(body.queryByRole('dialog')).toBeNull())
  }
}
