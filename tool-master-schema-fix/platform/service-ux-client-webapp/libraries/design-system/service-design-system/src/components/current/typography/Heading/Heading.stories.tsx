import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { HEADING_DEFAULTS, Heading } from './Heading'

// Generic play function for all heading stories
const headingPlay = async ({
  canvasElement,
  args
}: {
  canvasElement: HTMLElement
  args: any
}) => {
  const { level, variant, children, className } = args
  const canvas = within(canvasElement)
  const heading = canvas.getByText(children)
  const headingLevel = level || HEADING_DEFAULTS.level

  // Check if the heading is rendered
  await expect(heading).toBeInTheDocument()

  // Check if it's the correct HTML element (h1-h6)
  await expect(heading.tagName.toLowerCase()).toBe(`h${headingLevel}`)

  // Check styling based on variant (or level if variant is not provided)
  const styleVariant = variant || `h${headingLevel}`

  // Map of expected style classes based on heading variant
  const variantClasses = {
    h1: 'text-5xl',
    h2: 'text-4xl',
    h3: 'text-3xl',
    h4: 'text-2xl',
    h5: 'text-xl',
    h6: 'text-lg'
  }

  // Check if it has the correct styling class for its variant
  await expect(heading).toHaveClass(
    variantClasses[styleVariant as keyof typeof variantClasses]
  )

  // If custom class is provided, check if it's applied
  if (className) {
    const classes = className.split(' ')
    for (const cls of classes) {
      await expect(heading).toHaveClass(cls)
    }
  }
}

const meta: Meta<typeof Heading> = {
  //title: 'Design System/Typography/Heading',
  component: Heading,
  parameters: {
    docs: {
      description: {
        component:
          'Deprecated: use Headline for all new heading typography usage.'
      }
    }
  },
  argTypes: {
    level: {
      control: { type: 'range', min: 1, max: 6, step: 1 },
      description: 'Heading level (h1-h6)',
      table: {
        type: { summary: 'number' },
        defaultValue: { summary: '1' }
      }
    },
    variant: {
      control: { type: 'select' },
      options: ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
      description:
        'Visual style variant, can be different from the semantic level',
      table: {
        type: { summary: 'string' },
        defaultValue: { summary: 'matches level' }
      }
    },
    children: {
      control: 'text',
      description: 'Heading content',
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
type Story = StoryObj<typeof Heading>

export const Default: Story = {
  args: {
    children: 'Heading Level 1 (h1)'
  },
  play: headingPlay
}

export const H1: Story = {
  args: {
    level: 1,
    children: 'Heading Level 1 (h1)'
  },
  play: headingPlay
}

export const H2: Story = {
  args: {
    level: 2,
    children: 'Heading Level 2 (h2)'
  },
  play: headingPlay
}

export const H3: Story = {
  args: {
    level: 3,
    children: 'Heading Level 3 (h3)'
  },
  play: headingPlay
}

export const H4: Story = {
  args: {
    level: 4,
    children: 'Heading Level 4 (h4)'
  },
  play: headingPlay
}

export const H5: Story = {
  args: {
    level: 5,
    children: 'Heading Level 5 (h5)'
  },
  play: headingPlay
}

export const H6: Story = {
  args: {
    level: 6,
    children: 'Heading Level 6 (h6)'
  },
  play: headingPlay
}

export const DifferentLevelAndVariant: Story = {
  args: {
    level: 2, // Semantically an h2
    variant: 'h1', // But styled like an h1
    children: 'Semantic h2 with h1 styling'
  },
  play: headingPlay
}

export const CustomStyles: Story = {
  args: {
    level: 3,
    className: 'text-primary font-bold italic underline',
    children: 'Heading with custom styles'
  },
  play: headingPlay
}
