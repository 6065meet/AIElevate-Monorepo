import type { Meta, StoryObj } from '@storybook/react'
import { useState } from 'react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import { FeedbackButtonSelectors } from '@/service-design-system/selectors/components/FeedbackButton'
import { FeedbackButton } from './FeedbackButton'

const meta: Meta<typeof FeedbackButton> = {
  title: 'Components/Feedback/FeedbackButton',
  component: FeedbackButton,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'A feedback button component for collecting user sentiment with thumbs up/down icons. Supports active state styling and accessibility features.'
      }
    }
  },
  argTypes: {
    variant: {
      control: { type: 'radio' },
      options: ['thumbs-up', 'thumbs-down'],
      description: 'The feedback variant (thumbs up or thumbs down)'
    },
    active: {
      control: { type: 'boolean' },
      description: 'Whether the button is in an active/selected state'
    },
    onPress: {
      action: 'pressed',
      description: 'Handler called when the button is pressed'
    }
  }
}

export default meta
type Story = StoryObj<typeof FeedbackButton>

/**
 * Default thumbs up button in inactive state
 */
export const DefaultThumbsUp: Story = {
  args: {
    variant: 'thumbs-up',
    active: false,
    onPress: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Verify button renders
    const button = canvas.getByTestId(FeedbackButtonSelectors.container)
    await expect(button).toBeInTheDocument()

    // Verify testIdKey is set to variant
    await expect(button).toHaveAttribute('data-testid-key', 'thumbs-up')

    // Verify icon is present
    const icon = canvas.getByTestId(FeedbackButtonSelectors.icon)
    await expect(icon).toBeInTheDocument()

    // Verify aria-label
    await expect(button).toHaveAccessibleName('Thumbs up')

    // Verify aria-pressed
    await expect(button).toHaveAttribute('aria-pressed', 'false')

    // Verify compact explicit size profile
    await expect(button).toHaveAttribute('data-size', 'sm')
    await expect(button).toHaveClass('h-6', 'px-2', 'gap-1')

    // Verify inactive state uses outline variant
    await expect(button).toHaveAttribute('data-variant', 'outline')
  }
}

/**
 * Active thumbs up button with prominent styling
 */
export const ActiveThumbsUp: Story = {
  args: {
    variant: 'thumbs-up',
    active: true,
    onPress: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = canvas.getByTestId(FeedbackButtonSelectors.container)

    // Verify aria-pressed reflects active state
    await expect(button).toHaveAttribute('aria-pressed', 'true')

    // Verify active state uses default variant
    await expect(button).toHaveAttribute('data-variant', 'default')
  }
}

/**
 * Thumbs up button with hover state
 */
export const HoverThumbsUp: Story = {
  args: {
    variant: 'thumbs-up',
    active: false,
    onPress: fn()
  },
  parameters: {
    pseudo: { hover: true }
  }
}

/**
 * Default thumbs down button in inactive state
 */
export const DefaultThumbsDown: Story = {
  args: {
    variant: 'thumbs-down',
    active: false,
    onPress: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Verify button renders with correct variant
    const button = canvas.getByTestId(FeedbackButtonSelectors.container)
    await expect(button).toBeInTheDocument()

    // Verify testIdKey is set to variant
    await expect(button).toHaveAttribute('data-testid-key', 'thumbs-down')

    // Verify aria-label
    await expect(button).toHaveAccessibleName('Thumbs down')

    // Verify compact explicit size profile
    await expect(button).toHaveAttribute('data-size', 'sm')

    // Verify inactive state uses outline variant
    await expect(button).toHaveAttribute('data-variant', 'outline')
  }
}

/**
 * Active thumbs down button with prominent styling
 */
export const ActiveThumbsDown: Story = {
  args: {
    variant: 'thumbs-down',
    active: true,
    onPress: fn()
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const button = canvas.getByTestId(FeedbackButtonSelectors.container)

    // Verify aria-pressed reflects active state
    await expect(button).toHaveAttribute('aria-pressed', 'true')

    // Verify active state uses default variant
    await expect(button).toHaveAttribute('data-variant', 'default')
  }
}

/**
 * Interactive example showing both buttons side-by-side
 */
export const BothButtons: Story = {
  render: () => {
    const [feedback, setFeedback] = useState<
      'thumbs-up' | 'thumbs-down' | null
    >(null)

    return (
      <div className="flex gap-2">
        <FeedbackButton
          variant="thumbs-up"
          active={feedback === 'thumbs-up'}
          onPress={() =>
            setFeedback(prev => (prev === 'thumbs-up' ? null : 'thumbs-up'))
          }
        />
        <FeedbackButton
          variant="thumbs-down"
          active={feedback === 'thumbs-down'}
          onPress={() =>
            setFeedback(prev => (prev === 'thumbs-down' ? null : 'thumbs-down'))
          }
        />
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Get both buttons
    const buttons = canvas.getAllByTestId(FeedbackButtonSelectors.container)
    await expect(buttons).toHaveLength(2)

    // Verify both start as inactive
    await expect(buttons[0]).toHaveAttribute('aria-pressed', 'false')
    await expect(buttons[1]).toHaveAttribute('aria-pressed', 'false')
    await expect(buttons[0]).toHaveAttribute('data-variant', 'outline')
    await expect(buttons[1]).toHaveAttribute('data-variant', 'outline')

    // Click thumbs up
    await userEvent.click(buttons[0])

    await waitFor(() => {
      expect(buttons[0]).toHaveAttribute('aria-pressed', 'true')
      expect(buttons[1]).toHaveAttribute('aria-pressed', 'false')
      expect(buttons[0]).toHaveAttribute('data-variant', 'default')
      expect(buttons[1]).toHaveAttribute('data-variant', 'outline')
    })

    // Verify testIdKey values remain stable
    await expect(buttons[0]).toHaveAttribute('data-testid-key', 'thumbs-up')
    await expect(buttons[1]).toHaveAttribute('data-testid-key', 'thumbs-down')
  }
}

/**
 * Example with custom testId and testIdKey
 */
export const CustomTestIds: Story = {
  args: {
    variant: 'thumbs-up',
    active: false,
    testId: 'custom-feedback-button',
    testIdKey: 'my-custom-key',
    onPress: fn()
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)

    // Verify custom testId
    const button = canvas.getByTestId('custom-feedback-button')
    await expect(button).toBeInTheDocument()

    // Verify custom testIdKey
    await expect(button).toHaveAttribute('data-testid-key', 'my-custom-key')

    // Click and verify onPress is called
    await userEvent.click(button)
    await expect(args.onPress).toHaveBeenCalledTimes(1)
  }
}
