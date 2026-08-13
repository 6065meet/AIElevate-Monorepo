import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { DISPLAY_DEFAULTS, Display } from './Display'

const displayVariantClasses = {
  large: '[font-size:var(--font-size-3xl)]',
  medium: '[font-size:var(--font-size-2xl)]',
  small: '[font-size:var(--font-size-xl)]'
} as const

const displayVariantByLevel = {
  1: 'large',
  2: 'medium',
  3: 'small',
  4: 'small',
  5: 'small',
  6: 'small'
} as const

// Generic play function for all display stories
const displayPlay = async ({
  canvasElement,
  args
}: {
  canvasElement: HTMLElement
  args: any
}) => {
  const { level, variant, children, className } = args
  const canvas = within(canvasElement)
  const display = canvas.getByText(children)
  const displayLevel = level || DISPLAY_DEFAULTS.level

  // Check if the display heading is rendered
  await expect(display).toBeInTheDocument()

  // Check if it's the correct semantic heading element (h1-h6)
  await expect(display.tagName.toLowerCase()).toBe(`h${displayLevel}`)

  const styleVariant =
    variant ||
    displayVariantByLevel[displayLevel as keyof typeof displayVariantByLevel]

  // Check if it has the correct variant class
  await expect(display).toHaveClass(
    displayVariantClasses[styleVariant as keyof typeof displayVariantClasses]
  )

  // Check if base display font class is always present
  await expect(display).toHaveClass('[font-family:var(--font-family-display)]')

  // If custom class is provided, check if it's applied
  if (className) {
    const classes = className.split(' ')
    for (const cls of classes) {
      await expect(display).toHaveClass(cls)
    }
  }
}

const meta: Meta<typeof Display> = {
  //title: 'Design System/Typography/Display',
  component: Display,
  argTypes: {
    level: {
      control: { type: 'range', min: 1, max: 6, step: 1 },
      description: 'Semantic heading level (h1-h6)',
      table: {
        type: { summary: 'number' },
        defaultValue: { summary: `${DISPLAY_DEFAULTS.level}` }
      }
    },
    variant: {
      control: { type: 'select' },
      options: ['large', 'medium', 'small'],
      description:
        'Visual display style variant, can be different from the semantic level',
      table: {
        type: { summary: 'string' },
        defaultValue: { summary: 'derived from level' }
      }
    },
    children: {
      control: 'text',
      description: 'Display content',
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
    }
  }
}

export default meta
type Story = StoryObj<typeof Display>

export const Default: Story = {
  args: {
    children: 'Display Default (derived from level 1 => large)'
  },
  play: displayPlay
}

export const Large: Story = {
  args: {
    variant: 'large',
    children: 'Display Large'
  },
  play: displayPlay
}

export const Medium: Story = {
  args: {
    variant: 'medium',
    children: 'Display Medium'
  },
  play: displayPlay
}

export const Small: Story = {
  args: {
    variant: 'small',
    children: 'Display Small'
  },
  play: displayPlay
}

export const DifferentLevelAndVariant: Story = {
  args: {
    level: 3,
    variant: 'large',
    children: 'Semantic h3 with display large styling'
  },
  play: displayPlay
}

export const CustomStyles: Story = {
  args: {
    level: 2,
    className: 'text-primary font-bold italic underline',
    children: 'Display with custom styles'
  },
  play: displayPlay
}
