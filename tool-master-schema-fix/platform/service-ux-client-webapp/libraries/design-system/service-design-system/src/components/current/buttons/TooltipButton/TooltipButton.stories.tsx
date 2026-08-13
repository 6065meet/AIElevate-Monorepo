import type { Meta, StoryObj } from '@storybook/react-vite'
import { CircleHelp } from 'lucide-react'
import { expect, waitFor, within } from 'storybook/test'
import { TooltipButtonSelectors } from '@/service-design-system/selectors/components'
import { TooltipButton } from './TooltipButton'

const meta = {
  title: 'Components/Buttons/TooltipButton',
  component: TooltipButton,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A focusable button paired with a design-system Tooltip. The tooltip is shown on both mouse hover and keyboard focus and is announced to screen readers, so the hint is reachable where a hover-only or disabled-button tooltip is not. Defaults to a small info icon; pass `children` to override it. For interactive/rich help or reliable touch support, use `PopoverButton` instead.'
      }
    }
  },
  args: {
    tooltip: 'Only admins can edit this record'
  },
  argTypes: {
    tooltip: { description: 'Content shown in the tooltip.' },
    isTooltipDisabled: {
      description: 'Disables only the tooltip; the button stays interactive.',
      control: 'boolean'
    },
    tooltipPlacement: {
      options: [undefined, 'top', 'bottom', 'start', 'end'],
      control: { type: 'inline-radio' }
    },
    tooltipSize: {
      description:
        'Discrete width cap for the tooltip so long content wraps instead of stretching. Defaults to `md`.',
      options: ['sm', 'md', 'lg', 'xl', 'none'],
      control: { type: 'inline-radio' }
    }
  },
  tags: ['autodocs']
} satisfies Meta<typeof TooltipButton>

export default meta
type Story = StoryObj<typeof meta>

/**
 * The default info-icon trigger. Its accessible name falls back to the string
 * tooltip, and the tooltip appears on keyboard focus (shown here) and hover.
 */
export const Default: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    // Accessible name falls back to the string tooltip, and the default icon renders.
    const trigger = canvas.getByRole('button', {
      name: args.tooltip as string
    })
    await expect(trigger).toBeVisible()
    await expect(trigger.querySelector('svg')).not.toBeNull()
    // Ships with an explicit, overridable default test id.
    await expect(trigger).toHaveAttribute(
      'data-testid',
      TooltipButtonSelectors.trigger
    )

    // Keyboard focus reveals the tooltip (no hover required).
    trigger.focus()
    await waitFor(() =>
      expect(body.getByRole('tooltip')).toHaveTextContent(
        args.tooltip as string
      )
    )

    // Blurring hides it again.
    trigger.blur()
    await waitFor(() => expect(body.queryByRole('tooltip')).toBeNull())
  }
}

/**
 * Any content can replace the default icon. When the trigger already contains
 * text, no `aria-label` is required.
 */
export const CustomTrigger: Story = {
  args: {
    tooltip: 'We use this to route your request to the right team',
    'aria-label': 'Why we ask',
    children: <CircleHelp className="size-4" aria-hidden="true" />
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    const trigger = canvas.getByRole('button', { name: 'Why we ask' })
    // Focus (keyboard path) reliably reveals the tooltip regardless of the
    // hover warm-up delay.
    trigger.focus()
    await waitFor(() =>
      expect(body.getByRole('tooltip')).toHaveTextContent(
        'We use this to route your request to the right team'
      )
    )
    trigger.blur()
  }
}

/**
 * With `isTooltipDisabled`, the button stays in the layout and remains
 * focusable, but no tooltip is shown. Useful for reserving space and toggling
 * the hint on and off without remounting.
 */
export const TooltipDisabled: Story = {
  args: {
    isTooltipDisabled: true
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    const trigger = canvas.getByRole('button')
    trigger.focus()
    // Give the tooltip a chance to (not) appear.
    await new Promise(resolve => setTimeout(resolve, 200))
    await expect(body.queryByRole('tooltip')).toBeNull()
  }
}

/**
 * Long content wraps within the `tooltipSize` width cap (default `md`) instead
 * of stretching across the viewport on a single line. Use `tooltipSize` rather
 * than a `max-w-*` className override.
 */
export const LongContentWraps: Story = {
  args: {
    tooltip:
      'Selects every option that matches your current filter. This is disabled when more than the allowed number of options match, so narrow the search to enable it.',
    tooltipSize: 'md'
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    const trigger = canvas.getByRole('button')
    trigger.focus()
    const tooltip = await waitFor(() => body.getByRole('tooltip'))
    await expect(tooltip).toHaveTextContent(args.tooltip as string)
    // The width cap keeps the tooltip narrow enough that long copy wraps.
    await expect(tooltip.getBoundingClientRect().width).toBeLessThanOrEqual(420)
  }
}
