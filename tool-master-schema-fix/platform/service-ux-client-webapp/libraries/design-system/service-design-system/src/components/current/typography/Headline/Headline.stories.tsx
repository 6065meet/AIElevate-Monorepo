import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, within } from 'storybook/test'
import { HEADLINE_DEFAULTS, Headline } from './Headline'

const headlineBaseClasses = [
  '[font-style:normal]',
  '[font-weight:700]'
] as const

const headlineVariantClasses = {
  heading: [
    '[color:var(--tokens-base-text)]',
    '[font-family:var(--font-family-header)]',
    '[font-size:var(--font-size-lg)]',
    '[line-height:var(--font-line-height-md)]',
    '[letter-spacing:-0.009rem]'
  ],
  subheading: [
    '[color:var(--tokens-base-text)]',
    '[font-family:var(--font-family-header)]',
    '[font-size:var(--font-size-md)]',
    '[line-height:var(--font-line-height-sm)]',
    '[letter-spacing:-0.00563rem]'
  ],
  cardTitle: [
    '[color:var(--tokens-base-text)]',
    '[font-family:var(--font-family-header)]',
    '[font-size:var(--font-size-md)]',
    '[line-height:var(--font-line-height-sm)]',
    '[letter-spacing:-0.00563rem]'
  ],
  actionCardTitle: [
    '[color:var(--tokens-base-text)]',
    '[font-family:var(--font-family-body)]',
    '[font-size:var(--font-size-md)]',
    '[line-height:var(--font-line-height-sm)]',
    '[letter-spacing:-0.00563rem]'
  ]
} as const

const headlinePlay = async ({
  canvasElement,
  args
}: {
  canvasElement: HTMLElement
  args: any
}) => {
  const { level, variant, children, className } = args
  const canvas = within(canvasElement)
  const headline = canvas.getByText(children)
  const headingLevel = level || HEADLINE_DEFAULTS.level

  await expect(headline).toBeInTheDocument()
  await expect(headline.tagName.toLowerCase()).toBe(`h${headingLevel}`)

  for (const cls of headlineBaseClasses) {
    await expect(headline).toHaveClass(cls)
  }

  const styleVariant = variant || HEADLINE_DEFAULTS.variant

  for (const cls of headlineVariantClasses[
    styleVariant as keyof typeof headlineVariantClasses
  ]) {
    await expect(headline).toHaveClass(cls)
  }

  if (className) {
    const classes = className.split(' ')
    for (const cls of classes) {
      await expect(headline).toHaveClass(cls)
    }
  }
}

const meta: Meta<typeof Headline> = {
  component: Headline,
  argTypes: {
    level: {
      control: { type: 'range', min: 1, max: 6, step: 1 },
      description: 'Semantic heading level (h1-h6)',
      table: {
        type: { summary: 'number' },
        defaultValue: { summary: `${HEADLINE_DEFAULTS.level}` }
      }
    },
    variant: {
      control: { type: 'select' },
      options: ['heading', 'subheading', 'cardTitle', 'actionCardTitle'],
      description: 'Headline visual variant',
      table: {
        type: { summary: 'string' },
        defaultValue: { summary: HEADLINE_DEFAULTS.variant }
      }
    },
    children: {
      control: 'text',
      description: 'Headline content',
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
type Story = StoryObj<typeof Headline>

export const Default: Story = {
  args: {
    children: 'Headline Default (heading)'
  },
  play: headlinePlay
}

export const Heading: Story = {
  args: {
    variant: 'heading',
    children: 'Headline Heading Variant'
  },
  play: headlinePlay
}

export const Subheading: Story = {
  args: {
    variant: 'subheading',
    children: 'Headline Subheading Variant'
  },
  play: headlinePlay
}

export const SemanticLevelAndSubheadingStyle: Story = {
  args: {
    level: 4,
    variant: 'subheading',
    children: 'Semantic h4 with subheading style'
  },
  play: headlinePlay
}

export const CardTitle: Story = {
  args: {
    level: 4,
    variant: 'cardTitle',
    children: 'Semantic h4 with card title style'
  },
  play: headlinePlay
}

export const ActionCardTitle: Story = {
  args: {
    level: 4,
    variant: 'actionCardTitle',
    children: 'Semantic h4 with action-card title style'
  },
  play: headlinePlay
}

export const CustomStyles: Story = {
  args: {
    variant: 'subheading',
    className: 'text-primary italic underline',
    children: 'Headline with custom styles'
  },
  play: headlinePlay
}
